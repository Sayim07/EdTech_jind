import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startApp } from './helpers.mjs';
import { cleanUp } from '../src/index.js';

const jpeg = new Uint8Array([255, 216, 255, 1, 2, 3, 255, 217]);

test('proctoring photos are kept in the database, private, and deleted when old', async () => {
  const app = startApp();
  const student = await app.account('photo@x.test');
  const other = await app.account('other@x.test');
  const teacher = await app.account('teacher@x.test', 'faculty');
  const path = `/files/proctoring/${student.id}/attempt1/snap-1.jpg`;
  const upload = (who, body = jpeg) => app.call('PUT', path, { token: who.token, raw: body, headers: { 'Content-Type': 'image/jpeg' } });

  assert.equal((await upload(other)).status, 403);
  assert.equal((await upload(student)).status, 200);
  assert.equal((await upload(student)).status, 403, 'a photo cannot be replaced');
  assert.equal(app.db.prepare('SELECT COUNT(*) AS n FROM photos').get().n, 1);
  assert.equal((await app.call('GET', path, { token: teacher.token })).status, 200);
  assert.equal((await app.call('GET', path, { token: student.token })).status, 403);

  await cleanUp(app.env);
  assert.equal(app.db.prepare('SELECT COUNT(*) AS n FROM photos').get().n, 1);
  app.db.prepare('UPDATE photos SET at = ?').run(Date.now() - 15 * 24 * 60 * 60 * 1000);
  await cleanUp(app.env);
  assert.equal((await app.call('GET', path, { token: teacher.token })).status, 404);
});
