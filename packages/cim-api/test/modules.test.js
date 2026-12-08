import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startApp } from './helpers.mjs';

async function shop() {
  const app = startApp();
  const admin = await app.account('admin@x.in', 'admin');
  const student = await app.account('s@x.in');
  await app.set(admin, 'courses/c1', { title: 'Diploma', status: 'published', price: 3000 });
  for (const [section, lesson] of [['m1', 'l1'], ['m2', 'l2']]) {
    await app.set(admin, `courses/c1/sections/${section}`, { title: section, order: 1, price: 500 });
    await app.set(admin, `courses/c1/lessons/${lesson}`, { sectionId: section, title: lesson, type: 'video' });
    await app.set(admin, `courses/c1/content/${lesson}`, { youtubeId: 'abcdefghijk' });
  }
  const buy = async (kind, refId) => {
    const order = await app.fn(student, 'createOrder', { kind, refId });
    assert.equal(order.status, 200, JSON.stringify(order.body));
    await app.fn(student, 'confirmTestPayment', { orderId: order.body.data.orderId });
    return order.body.data;
  };
  const open = async (lesson) => (await app.get(student, `courses/c1/content/${lesson}`)).status === 200;
  const file = async (lesson) => (await app.call('POST', '/files-url', { token: student.token, json: { path: `courses/c1/${lesson}/a.mp3` } })).status === 200;
  const grant = async () => (await app.get(student, `enrollments/${student.id}_c1`)).body.data;
  return { app, admin, student, buy, open, file, grant };
}

test('one module opens only that module', async () => {
  const { app, student, buy, open, file, grant } = await shop();
  assert.equal(await open('l1'), false);
  const order = await buy('module', 'c1:m1');
  assert.equal(order.amount, 500);
  assert.deepEqual((await grant()).modules, ['m1']);
  assert.deepEqual([await open('l1'), await open('l2'), await file('l1'), await file('l2')], [true, false, true, false]);
  assert.equal((await app.fn(student, 'createOrder', { kind: 'module', refId: 'c1:m1' })).status, 409);
  assert.equal((await app.fn(student, 'claimCertificate', { courseId: 'c1' })).status, 400);
  // A student cannot widen their own access
  assert.notEqual((await app.set(student, `enrollments/${student.id}_c1`, { modules: null }, true)).status, 200);
});

test('a module with no price is not sold, and the whole course opens everything', async () => {
  const { app, admin, student, buy, open, grant } = await shop();
  await app.set(admin, 'courses/c1/sections/m2', { price: 0 }, true);
  assert.equal((await app.fn(student, 'createOrder', { kind: 'module', refId: 'c1:m2' })).status, 404);
  await buy('module', 'c1:m1');
  await buy('course', 'c1');
  assert.equal((await grant()).modules, null);
  assert.deepEqual([await open('l1'), await open('l2')], [true, true]);
});

test('a refund takes back only the module that was refunded', async () => {
  const { app, admin, buy, open, grant } = await shop();
  const first = await buy('module', 'c1:m1');
  const second = await buy('module', 'c1:m2');
  await app.fn(admin, 'refundOrder', { orderId: second.orderId });
  assert.deepEqual([await open('l1'), await open('l2')], [true, false]);
  const whole = await buy('course', 'c1');
  await app.fn(admin, 'refundOrder', { orderId: whole.orderId });
  assert.deepEqual([await open('l1'), await open('l2')], [true, false]);
  await app.fn(admin, 'refundOrder', { orderId: first.orderId });
  assert.equal(await grant(), null);
});

async function finishable() {
  const s = await shop();
  const { app, admin, student, buy } = s;
  await app.set(admin, 'courses/c1/lessons/a1', { sectionId: 'm2', title: 'Essay', type: 'assignment' });
  await buy('course', 'c1');
  const done = (ids) =>
    app.set(student, `progress/${student.id}_c1`, { userId: student.id, courseId: 'c1', completed: Object.fromEntries(ids.map((id) => [id, true])) }, true);
  const status = async () => (await app.fn(student, 'certificateStatus', { courseId: 'c1' })).body.data;
  const submit = () =>
    app.set(student, `submissions/${student.id}_a1`, { userId: student.id, courseId: 'c1', lessonId: 'a1', filePath: `submissions/${student.id}/a1/e.pdf`, status: 'submitted' });
  const grade = () => app.set(admin, `submissions/${student.id}_a1`, { status: 'graded', marks: 8 }, true);
  return { ...s, done, status, submit, grade };
}

test('automatic certificates: one per module, then the course, once assignments are checked', async () => {
  const { app, student, done, status, submit, grade } = await finishable();
  await done(['l1']);
  let at = await status();
  assert.equal(Boolean(at.modules[0].code), true);
  assert.equal(at.whole.code, null);
  const pdf = await app.call('PUT', `/files/submissions/${student.id}/a1/e.pdf`, { token: student.token, raw: '%PDF-1.4', headers: { 'Content-Type': 'application/pdf' } });
  assert.equal(pdf.status, 200);
  assert.equal((await submit()).status, 200);
  await done(['l1', 'l2', 'a1']);
  assert.equal((await status()).whole.code, null, 'the assignment is not checked yet');
  assert.equal((await grade()).status, 200);
  at = await status();
  assert.deepEqual([Boolean(at.modules[1].code), Boolean(at.whole.code)], [true, true]);
  const seen = await app.fn(null, 'verifyCertificate', { code: at.modules[0].code });
  assert.equal(seen.body.data.courseTitle, 'Diploma: m1');
});

test('manual certificates wait for the institute', async () => {
  const { app, admin, student, done, status } = await finishable();
  await app.set(admin, 'courses/c1', { certificateMode: 'manual' }, true);
  await done(['l1']);
  assert.equal((await status()).modules[0].code, null);
  assert.equal((await app.fn(student, 'claimCertificate', { courseId: 'c1', sectionId: 'm1' })).status, 400);
  assert.equal((await app.fn(student, 'certificatesDue', { courseId: 'c1' })).status, 403);
  const waiting = (await app.fn(admin, 'certificatesDue', { courseId: 'c1' })).body.data.waiting;
  assert.deepEqual(waiting.map((w) => w.sectionId), ['m1']);
  assert.equal((await app.fn(admin, 'issueCertificate', { userId: student.id, courseId: 'c1', sectionId: 'm1' })).status, 200);
  assert.equal(Boolean((await status()).modules[0].code), true);
  assert.equal((await app.fn(admin, 'certificatesDue', { courseId: 'c1' })).body.data.waiting.length, 0);
});

test('course documents are read with the login; no link to them is ever made', async () => {
  const { app, student, admin, buy } = await shop();
  await buy('course', 'c1');
  await app.call('PUT', '/files/courses/c1/l1/a.pdf', { token: admin.token, raw: '%PDF-1.4', headers: { 'Content-Type': 'application/pdf' } });
  const link = (token, path) => app.call('POST', '/files-url', { token, json: { path } });
  assert.equal((await link(student.token, 'courses/c1/l1/a.pdf')).status, 403);
  assert.equal((await link(student.token, 'courses/c1/l1/slides.pptx')).status, 403);
  assert.equal((await link(student.token, 'papers/2025.pdf')).status, 403);
  assert.equal((await link(admin.token, 'courses/c1/l1/a.pdf')).status, 200);
  // The viewer inside the site and the apps still reads it
  assert.equal((await app.call('GET', '/files/courses/c1/l1/a.pdf', { token: student.token })).status, 200);
  assert.equal((await app.call('GET', '/files/courses/c1/l1/a.pdf', {})).status, 403);
});

test('a teacher handles certificates only for their own courses', async () => {
  const { app, admin, student } = await shop();
  const teacher = await app.account('t@x.in', 'faculty');
  const ask = () => app.fn(teacher, 'certificatesDue', { courseId: 'c1' });
  assert.equal((await ask()).status, 403);
  assert.equal((await app.fn(teacher, 'issueCertificate', { userId: student.id, courseId: 'c1' })).status, 403);
  assert.equal((await app.fn(teacher, 'certificateStatus', { courseId: 'c1', userId: student.id })).status, 403);
  await app.set(admin, 'courses/c1', { facultyIds: [teacher.id] }, true);
  assert.equal((await ask()).status, 200);
});

test('moving from modules to the full course: money already paid comes off only where the course allows it', async () => {
  const { app, admin, student, buy, grant } = await shop();
  const first = await buy('module', 'c1:m1');
  const preview = async () => (await app.fn(student, 'previewPrice', { kind: 'course', refId: 'c1' })).body.data;

  const full = await preview();
  assert.equal(full.credit, 0);
  assert.equal(full.amount, full.subtotal);

  await app.set(admin, 'courses/c1', { upgradeCredit: true }, true);
  const less = await preview();
  assert.ok(less.credit > 0);
  assert.equal(less.amount, less.subtotal - less.credit);

  const whole = await buy('course', 'c1');
  assert.equal((await grant()).modules, null);
  const saved = (await app.get(admin, `orders/${whole.orderId}`)).body.data;
  assert.equal(saved.amount, less.amount);
  assert.equal(saved.upgradeCredit, less.credit);

  // The module money is inside the upgrade, so it is refunded only after the upgrade
  assert.equal((await app.fn(admin, 'refundOrder', { orderId: first.orderId })).status, 400);
  assert.equal((await app.fn(admin, 'refundOrder', { orderId: whole.orderId })).status, 200);
  assert.deepEqual((await grant()).modules, ['m1']);
  assert.equal((await app.fn(admin, 'refundOrder', { orderId: first.orderId })).status, 200);
});
