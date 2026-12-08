import test from 'node:test';
import assert from 'node:assert/strict';
import { key, startApp } from './helpers.mjs';

const MAIL = { RESEND_API_KEY: 'k', MAIL_FROM: 'noreply@a.test', DEV: 'false' };

test('a new student confirms the email first and is welcomed afterwards', async (t) => {
  const sent = [];
  t.mock.method(globalThis, 'fetch', async (_url, init) => {
    const body = JSON.parse(init.body);
    sent.push({ subject: body.subject, link: body.text.match(/https?:\/\/\S+/)?.[0] });
    return new Response('OK');
  });
  const app = startApp(MAIL);
  const made = (await app.call('POST', '/auth/sign-up', { json: { email: 'new@a.test', name: 'New', key: key('password-1') } })).body;
  assert.equal(made.user.mustVerify, true);
  const who = { token: made.token };
  assert.equal((await app.fn(who, 'feed', {})).status, 401);

  await new Promise((r) => setTimeout(r, 30));
  assert.equal(sent.at(-1).subject, 'Confirm your email address');
  const token = new URL(sent.at(-1).link).searchParams.get('token');
  assert.equal((await app.call('POST', '/auth/verify', { json: { token } })).status, 200);
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(sent.at(-1).subject, 'Welcome to Central Institute of Management');
  assert.equal((await app.call('GET', '/auth/me', who)).body.user.mustVerify, false);
  assert.equal((await app.fn(who, 'feed', {})).status, 200);
});

test('an admin can switch off and delete students and staff, but not themself', async () => {
  const app = startApp();
  const admin = await app.account('boss@a.test', 'admin');
  const pupil = await app.account('pupil@a.test');
  const login = () => app.call('POST', '/auth/login', { json: { email: pupil.email, key: key('password-1') } });

  assert.equal((await app.fn(pupil, 'setAccountState', { userId: admin.id, disabled: true })).status, 403);
  assert.equal((await app.fn(admin, 'setAccountState', { userId: admin.id, disabled: true })).status, 400);
  assert.equal((await app.fn(admin, 'removeAccount', { userId: admin.id })).status, 400);

  assert.equal((await app.fn(admin, 'setAccountState', { userId: pupil.id, disabled: true })).status, 200);
  assert.equal((await app.call('GET', '/auth/me', pupil)).body.user, null);
  assert.equal((await login()).body.code, 'auth/user-disabled');
  assert.deepEqual((await app.fn(admin, 'disabledAccounts', {})).body.data.ids, [pupil.id]);

  await app.fn(admin, 'setAccountState', { userId: pupil.id, disabled: false });
  assert.equal((await login()).status, 200);

  const teacher = await app.account('teach@a.test', 'faculty');
  for (const person of [pupil, teacher]) assert.equal((await app.fn(admin, 'removeAccount', { userId: person.id })).status, 200);
  assert.equal((await login()).status, 401);
});
