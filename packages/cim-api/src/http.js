export class HttpError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code || ({ 400: 'invalid-argument', 401: 'unauthenticated', 403: 'permission-denied', 404: 'not-found', 429: 'resource-exhausted' }[status] ?? 'internal');
  }
}

export async function body(request) {
  try {
    return await request.json();
  } catch {
    throw new HttpError(400, 'Send JSON.');
  }
}

/** Fails once `bucket` has been used `max` times inside the window. */
export async function rateLimit(env, bucket, max, windowMs, { record = true } = {}) {
  const since = Date.now() - windowMs;
  const row = await env.DB.prepare('SELECT COUNT(*) AS n FROM attempts WHERE bucket = ? AND at > ?').bind(bucket, since).first();
  if (row.n >= max) throw new HttpError(429, 'Too many attempts. Please try again later.', 'auth/too-many-requests');
  if (record) await recordAttempt(env, bucket);
}

export const recordAttempt = (env, bucket) => env.DB.prepare('INSERT INTO attempts (bucket, at) VALUES (?, ?)').bind(bucket, Date.now()).run();
export const clearAttempts = (env, bucket) => env.DB.prepare('DELETE FROM attempts WHERE bucket = ?').bind(bucket).run();

const encoder = new TextEncoder();
export const hex = (buffer) => [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('');
export const sha256 = async (text) => hex(await crypto.subtle.digest('SHA-256', encoder.encode(text)));
export const randomHex = (bytes) => hex(crypto.getRandomValues(new Uint8Array(bytes)));

export async function hmac(secret, data) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, typeof data === 'string' ? encoder.encode(data) : data));
}

/** Compares in constant time. */
export function sameString(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
