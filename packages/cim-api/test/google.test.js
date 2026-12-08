import test from 'node:test';
import assert from 'node:assert/strict';
import { key, startApp } from './helpers.mjs';

const CLIENT = '123-abc.apps.googleusercontent.com';
const pair = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const jwk = { ...(await crypto.subtle.exportKey('jwk', pair.publicKey)), kid: 'one' };
const part = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');

async function token(changes = {}) {
  const claims = { iss: 'https://accounts.google.com', aud: CLIENT, exp: Math.floor(Date.now() / 1000) + 600, email: 'Asha@a.test', email_verified: true, name: 'Asha', ...changes };
  const text = `${part({ alg: 'RS256', kid: 'one' })}.${part(claims)}`;
  const sign = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', pair.privateKey, Buffer.from(text));
  return `${text}.${Buffer.from(sign).toString('base64url')}`;
}

const google = (app, credential) => app.call('POST', '/auth/google', { json: { credential } });
const certs = (t) => t.mock.method(globalThis, 'fetch', async () => Response.json({ keys: [jwk] }));

test('Google sign-in makes a student once, and refuses tokens that are not meant for us', async (t) => {
  certs(t);
  const app = startApp({ GOOGLE_CLIENT_ID: CLIENT });
  assert.equal((await app.call('GET', '/health')).body.googleClientId, CLIENT);

  const first = await google(app, await token());
  assert.equal(first.status, 200);
  assert.equal(first.body.user.email, 'asha@a.test');
  assert.equal(first.body.user.role, 'student');
  assert.equal((await google(app, await token())).body.user.uid, first.body.user.uid);

  const forged = (await token()).slice(0, -8) + 'AAAAAAAA';
  for (const bad of [forged, await token({ aud: 'someone-else' }), await token({ exp: 1 }), await token({ email_verified: false }), await token({ iss: 'https://evil.test' }), 'nonsense']) {
    assert.equal((await google(app, bad)).status, 401);
  }
  assert.equal((await google(startApp(), await token())).status, 400);
});

test('Google never removes the password of an unconfirmed staff account', async (t) => {
  certs(t);
  const app = startApp({ GOOGLE_CLIENT_ID: CLIENT });
  await app.account('asha@a.test', 'admin');
  assert.equal((await google(app, await token())).status, 403);
  assert.equal((await app.call('POST', '/auth/login', { json: { email: 'asha@a.test', key: key('password-1') } })).status, 200);
});

test('Google takes an unconfirmed account away from whoever set its password, and can delete it', async (t) => {
  certs(t);
  const app = startApp({ GOOGLE_CLIENT_ID: CLIENT });
  const stranger = await app.account('asha@a.test');
  const owner = (await google(app, await token())).body;
  assert.equal(owner.user.uid, stranger.id);
  assert.equal((await app.call('GET', '/auth/me', stranger)).body.user, null);
  assert.equal((await app.call('POST', '/auth/login', { json: { email: 'asha@a.test', key: key('password-1') } })).status, 401);

  const remove = async (credential) => app.call('POST', '/auth/delete', { token: owner.token, json: { credential } });
  assert.equal((await remove(await token({ email: 'other@a.test' }))).status, 401);
  assert.equal((await remove(await token())).status, 200);
  assert.equal((await app.call('GET', '/auth/me', { token: owner.token })).body.user, null);
});
