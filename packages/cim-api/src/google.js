// Checks that a "Sign in with Google" token really comes from Google, was made for this site and
// has not run out. Only the public client ID is needed; there is no client secret.
import { HttpError } from './http.js';

const CERTS = 'https://www.googleapis.com/oauth2/v3/certs';
const ISSUERS = ['accounts.google.com', 'https://accounts.google.com'];
let cache = { at: 0, keys: [] };

const bytes = (text) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const json = (part) => JSON.parse(new TextDecoder().decode(bytes(part)));

async function signingKey(kid) {
  const fresh = Date.now() - cache.at < 60 * 60 * 1000;
  if (!fresh || !cache.keys.some((k) => k.kid === kid)) {
    const res = await fetch(CERTS);
    if (!res.ok) throw new HttpError(502, 'Google could not be reached. Try again.');
    cache = { at: Date.now(), keys: (await res.json()).keys || [] };
  }
  return cache.keys.find((k) => k.kid === kid);
}

/** The person named in a Google ID token: { email, name }. */
export async function googlePerson(env, credential) {
  const refused = () => new HttpError(401, 'Google sign-in did not work. Try again.', 'auth/invalid-credential');
  if (!env.GOOGLE_CLIENT_ID) throw new HttpError(400, 'Google sign-in is not switched on.', 'auth/operation-not-allowed');
  let header, claims, signature, signed;
  try {
    const [head, body, sign] = String(credential || '').split('.');
    header = json(head);
    claims = json(body);
    signature = bytes(sign);
    signed = new TextEncoder().encode(`${head}.${body}`);
  } catch {
    throw refused();
  }
  const jwk = header.alg === 'RS256' && (await signingKey(header.kid));
  if (!jwk) throw refused();
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const genuine = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, signature, signed);
  const ok = genuine && ISSUERS.includes(claims.iss) && claims.aud === env.GOOGLE_CLIENT_ID && claims.exp * 1000 > Date.now();
  if (!ok || !claims.email || claims.email_verified !== true) throw refused();
  return { email: String(claims.email).toLowerCase(), name: String(claims.name || '').trim().slice(0, 80) };
}
