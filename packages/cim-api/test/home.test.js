import test from 'node:test';
import assert from 'node:assert/strict';
import { startApp } from './helpers.mjs';

test('anyone reads the home page settings and banners, only an admin changes them', async () => {
  const app = startApp();
  const admin = await app.account('boss@a.test', 'admin');
  const developer = await app.account('dev@a.test', 'developer');
  const teacher = await app.account('t@a.test', 'faculty');

  assert.equal((await app.set(admin, 'settings/home', { title: 'Hello' })).status, 200);
  assert.equal((await app.set(developer, 'settings/home', { title: 'Again' })).status, 200);
  assert.equal((await app.set(teacher, 'settings/home', { title: 'No' })).status, 403);
  assert.equal((await app.get(null, 'settings/home')).body.data.title, 'Again');

  const picture = { raw: 'png', headers: { 'Content-Type': 'image/png' } };
  assert.equal((await app.call('PUT', '/files/site/a.png', { token: teacher.token, ...picture })).status, 403);
  assert.equal((await app.call('PUT', '/files/site/a.png', { token: admin.token, ...picture })).status, 200);
  assert.equal((await app.call('GET', '/files/site/a.png')).status, 200);
  assert.equal((await app.call('DELETE', '/files/site/a.png', { token: teacher.token })).status, 403);
});
