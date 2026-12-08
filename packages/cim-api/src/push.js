// Browser push notifications (free: the browser makers deliver them). We send an empty
// "something new" ping; the app shows a general notification and the details are in the bell.
import { HttpError, body } from './http.js';

// Only real push services, so nobody can make the server call an address of their choosing
const SERVICES = [/^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /\.notify\.windows\.com$/, /^web\.push\.apple\.com$/];
const MAX_SENDS = 35; // outgoing requests allowed per call on the free plan, with room to spare

const bytesOf = (b64) => Uint8Array.from(atob(b64.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const b64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const text = (s) => b64(new TextEncoder().encode(s));

export const pushReady = (env) => Boolean(env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY);

export const pushKey = ({ env }) => ({ key: pushReady(env) ? env.VAPID_PUBLIC_KEY : null });

function endpointOf(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new HttpError(400, 'Bad subscription.');
  }
  if (url.protocol !== 'https:' || !SERVICES.some((s) => s.test(url.hostname)) || value.length > 600) throw new HttpError(400, 'Bad subscription.');
  return value;
}

export async function pushSubscribe(app, request) {
  if (!app.user) throw new HttpError(401, 'Please log in.');
  const endpoint = endpointOf((await body(request)).endpoint);
  await app.env.DB.prepare('INSERT OR REPLACE INTO push_subs (endpoint, user_id, at) VALUES (?, ?, ?)').bind(endpoint, app.user.id, Date.now()).run();
  return { ok: true };
}

export async function pushUnsubscribe(app, request) {
  if (!app.user) throw new HttpError(401, 'Please log in.');
  const { endpoint } = await body(request);
  await app.env.DB.prepare('DELETE FROM push_subs WHERE endpoint = ? AND user_id = ?').bind(String(endpoint || ''), app.user.id).run();
  return { ok: true };
}

async function vapid(env, endpoint) {
  const point = bytesOf(env.VAPID_PUBLIC_KEY);
  const key = await crypto.subtle.importKey(
    'jwk',
    { kty: 'EC', crv: 'P-256', x: b64(point.slice(1, 33)), y: b64(point.slice(33, 65)), d: env.VAPID_PRIVATE_KEY },
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign'],
  );
  const head = text(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
  const claims = text(
    JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: `mailto:${env.ADMIN_EMAIL || 'admin@example.com'}` }),
  );
  const signature = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(`${head}.${claims}`));
  return `vapid t=${head}.${claims}.${b64(signature)}, k=${env.VAPID_PUBLIC_KEY}`;
}

async function send(env) {
  const { results } = await env.DB.prepare('SELECT endpoint FROM push_subs ORDER BY at DESC LIMIT ?').bind(MAX_SENDS).all();
  const dead = [];
  for (const { endpoint } of results) {
    const res = await fetch(endpoint, { method: 'POST', headers: { TTL: '86400', Authorization: await vapid(env, endpoint) } });
    if (res.status === 404 || res.status === 410) dead.push(endpoint);
  }
  if (dead.length) await env.DB.prepare(`DELETE FROM push_subs WHERE endpoint IN (${dead.map(() => '?').join(',')})`).bind(...dead).run();
}

/** Tells the most recently subscribed devices that something new arrived. Never blocks or fails the caller. */
export function pingDevices(app) {
  if (!pushReady(app.env)) return;
  const job = send(app.env).catch((err) => console.error('push', err));
  if (app.waitUntil) app.waitUntil(job);
}
