import test from 'node:test';
import assert from 'node:assert/strict';
import { startApp } from './helpers.mjs';

test('the Android app downloads without a login, and nobody can replace it through the site', async () => {
  const app = startApp();
  assert.equal((await app.call('GET', '/app/android')).status, 404);
  await app.env.FILES.put('android-app.apk', new TextEncoder().encode('apk bytes'));
  const got = await app.call('GET', '/app/android');
  assert.equal(got.status, 200);
  assert.equal(got.body, 'apk bytes');

  const admin = await app.account('boss@a.test', 'admin');
  const put = await app.call('PUT', '/files/android-app.apk', { token: admin.token, raw: 'x', headers: { 'Content-Type': 'application/octet-stream' } });
  assert.equal(put.status, 400);
});
