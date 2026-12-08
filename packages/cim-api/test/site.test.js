import test from 'node:test';
import assert from 'node:assert/strict';
import { serveSite, shellFor } from '../src/site.js';

test('staff addresses get the staff app, everything else the student app', () => {
  for (const p of ['/admin', '/admin/courses', '/faculty/login', '/developer/system']) assert.equal(shellFor(p), '/_staff/');
  for (const p of ['/', '/student/library', '/courses', '/administrator']) assert.equal(shellFor(p), '/');
});

test('old login addresses lead to the one login page', async () => {
  const go = async (path) => (await serveSite({ ASSETS: {} }, null, new URL(path, 'https://a.test'))).headers.get('Location');
  assert.equal(await go('/student/login'), 'https://a.test/login');
  assert.equal(await go('/admin/login'), 'https://a.test/login?next=%2Fadmin');
  assert.equal(await go('/faculty/login/'), 'https://a.test/login?next=%2Ffaculty');
});
