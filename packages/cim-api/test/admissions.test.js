import test from 'node:test';
import assert from 'node:assert/strict';
import { startApp } from './helpers.mjs';

const application = { name: 'Asha', email: 'asha@t.test', phone: '+91 90000 00000', programme: 'Banking Management', status: 'new' };

test('admissions: anyone can apply, only admins can read or move an application', async () => {
  const app = startApp();
  const admin = await app.account('admin@t.test', 'admin');
  const faculty = await app.account('faculty@t.test', 'faculty');
  const student = await app.account('student@t.test');

  assert.equal((await app.set(null, 'applications/a1', application)).status, 200);
  assert.equal((await app.set(student, 'applications/a2', application)).status, 200);

  for (const who of [null, student, faculty]) {
    assert.notEqual((await app.query(who, 'applications')).status, 200);
    assert.notEqual((await app.get(who, 'applications/a1')).status, 200);
    assert.notEqual((await app.set(who, 'applications/a1', { status: 'admitted' }, true)).status, 200);
  }
  assert.equal((await app.query(admin, 'applications')).body.docs.length, 2);
  assert.equal((await app.set(admin, 'applications/a1', { status: 'contacted' }, true)).status, 200);
});

test('admissions: the server rejects unknown fields and incomplete forms, and sets status and time itself', async () => {
  const app = startApp();
  const admin = await app.account('admin@t.test', 'admin');

  assert.notEqual((await app.set(null, 'applications/b1', { ...application, role: 'admin' })).status, 200);
  assert.notEqual((await app.set(null, 'applications/b2', { ...application, phone: '' })).status, 200);
  assert.notEqual((await app.set(null, 'applications/b3', { ...application, message: 'x'.repeat(1001) })).status, 200);

  assert.equal((await app.set(null, 'applications/b4', { ...application, status: 'admitted', createdAt: 1 })).status, 200);
  const saved = (await app.get(admin, 'applications/b4')).body.data;
  assert.equal(saved.status, 'new');
  assert.ok(saved.createdAt > 1);
});
