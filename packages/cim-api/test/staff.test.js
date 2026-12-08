import { test } from 'node:test';
import assert from 'node:assert/strict';
import { key, startApp } from './helpers.mjs';

test('an admin makes a teacher who may work only in the switched-on areas', async () => {
  const app = startApp();
  const admin = await app.account('boss@s.test', 'admin');
  await app.set(admin, 'courses/c1', { title: 'Physics', status: 'published', price: 10 });

  const bad = await app.fn(admin, 'addStaff', { email: 't@s.test', name: 'T', role: 'faculty', areas: [] });
  assert.equal(bad.status, 400);
  const made = await app.fn(admin, 'addStaff', { email: 't@s.test', name: 'T', role: 'faculty', areas: ['questions'], courseIds: ['c1'] });
  assert.equal(made.status, 200, JSON.stringify(made.body));
  const token = new URL(made.body.data.passwordLink).searchParams.get('token');
  const joined = (await app.call('POST', '/auth/reset', { json: { token, key: key('chosen-pass') } })).body;
  assert.equal(joined.user.role, 'faculty');
  assert.deepEqual(joined.user.areas, ['questions']);
  const teacher = { token: joined.token, id: joined.user.uid };
  assert.deepEqual((await app.call('GET', '/auth/me', { token: teacher.token })).body.user.areas, ['questions']);

  assert.equal((await app.set(teacher, 'questions/q1', { question: 'x', chapter: 'c', difficulty: 'Easy' })).status, 200);
  assert.equal((await app.set(teacher, 'announcements/a1', { title: 'Hi' })).status, 403);
  assert.equal((await app.set(teacher, 'courses/mine', { title: 'No' })).status, 403);
  assert.equal((await app.query(teacher, 'submissions')).status, 403);
  assert.equal((await app.fn(teacher, 'chatMessages', { room: 'course:c1' })).status, 403);
  assert.equal((await app.fn(teacher, 'addStaff', { email: 'z@s.test', name: 'Z', role: 'admin' })).status, 403);

  assert.equal((await app.fn(admin, 'staffAreas', { userId: teacher.id, areas: ['announcements', 'chat'] })).status, 200);
  assert.equal((await app.set(teacher, 'announcements/a1', { title: 'Hi' })).status, 200);
  assert.equal((await app.set(teacher, 'questions/q2', { question: 'y' })).status, 403);
  const list = (await app.fn(admin, 'staffList', {})).body.data.staff;
  assert.deepEqual(list.find((s) => s.id === teacher.id).areas, ['announcements', 'chat']);
});

test('keys saved on the Settings page take effect, and secret ones never come back', async () => {
  const app = startApp();
  const admin = await app.account('boss@k.test', 'admin');
  const student = await app.account('kid@k.test');
  assert.equal((await app.fn(student, 'getConfig', {})).status, 403);
  assert.equal((await app.fn(student, 'saveConfig', { values: { SITE_URL: 'https://evil.test' } })).status, 403);
  assert.equal((await app.fn(admin, 'saveConfig', { values: { SITE_URL: 'http://x' } })).status, 400);
  assert.equal((await app.fn(admin, 'saveConfig', { values: { DB: 'x' } })).status, 400);

  const values = { EMAILJS_SERVICE_ID: 'service_a', EMAILJS_TEMPLATE_ID: 'template_b', EMAILJS_PUBLIC_KEY: 'public_c', EMAILJS_PRIVATE_KEY: 'private-secret-1234', SITE_URL: 'https://cimindia.co.in/' };
  assert.equal((await app.fn(admin, 'saveConfig', { values })).status, 200);
  assert.equal((await app.call('GET', '/health')).body.mail, true);
  const seen = (await app.fn(admin, 'getConfig', {})).body.data.fields;
  assert.ok(!JSON.stringify(seen).includes('private-secret'));
  assert.equal(seen.find((f) => f.name === 'EMAILJS_PRIVATE_KEY').ending, '1234');
  assert.equal(seen.find((f) => f.name === 'SITE_URL').value, 'https://cimindia.co.in');

  const real = globalThis.fetch;
  let sent;
  globalThis.fetch = async (url, options) => {
    sent = JSON.parse(options.body);
    return new Response('API access is disabled', { status: 403 });
  };
  try {
    const tried = (await app.fn(admin, 'testMail', { to: 'someone@k.test' })).body.data;
    assert.match(tried.status, /failed \(403\) API access is disabled/);
    assert.equal(sent.accessToken, 'private-secret-1234');
    await app.settle();
  } finally {
    globalThis.fetch = real;
  }

  assert.equal((await app.fn(admin, 'saveConfig', { clear: ['EMAILJS_PRIVATE_KEY'] })).status, 200);
  assert.equal((await app.call('GET', '/health')).body.mail, false);
});
