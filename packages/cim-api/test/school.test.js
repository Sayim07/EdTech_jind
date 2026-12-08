import { test } from 'node:test';
import assert from 'node:assert/strict';
import { key, startApp } from './helpers.mjs';

async function school() {
  const app = startApp();
  const admin = await app.account('admin@s.test', 'admin');
  const faculty = await app.account('teacher@s.test', 'faculty');
  const other = await app.account('teacher2@s.test', 'faculty');
  const student = await app.account('kid@s.test');
  assert.equal((await app.set(admin, 'courses/c1', { title: 'Physics', status: 'published', price: 1000, validityDays: 30, lessonCount: 1 })).status, 200);
  await app.set(admin, 'courses/c1/lessons/l1', { title: 'One', type: 'note' });
  return { app, admin, faculty, other, student };
}

test('staff add students by hand, with no bill or with a manual invoice', async () => {
  const { app, admin, faculty, student } = await school();
  const add = (who, data) => app.fn(who, 'addStudent', data);

  assert.equal((await add(faculty, { email: 'a@s.test', name: 'A', billing: 'none' })).status, 403);

  const offline = await add(admin, { email: 'offline@s.test', name: 'Offline Kid', billing: 'none', items: [{ kind: 'course', refId: 'c1' }] });
  assert.equal(offline.status, 200, JSON.stringify(offline.body));
  const made = offline.body.data;
  assert.equal(made.orderId, null);
  assert.match(made.passwordLink, /reset-password\?token=/);
  assert.equal(app.db.prepare("SELECT COUNT(*) AS n FROM docs WHERE collection = 'orders'").get().n, 0);

  // The student chooses a password from the link and sees the course
  const token = new URL(made.passwordLink).searchParams.get('token');
  const done = await app.call('POST', '/auth/reset', { json: { token, key: key('chosen-pass') } });
  assert.equal(done.status, 200);
  const grant = await app.get({ token: done.body.token }, `enrollments/${made.userId}_c1`);
  assert.equal(grant.body.data.source, 'offline');
  assert.ok(grant.body.data.expiresAt > Date.now());

  const billed = (await add(admin, { email: 'kid@s.test', billing: 'manual', amount: 700, method: 'cash', items: [{ kind: 'course', refId: 'c1' }] })).body.data;
  assert.equal(billed.created, false);
  assert.match(billed.invoiceNo, /^DS-\d{4}-00001$/);
  const bill = (await app.fn(student, 'invoice', { orderId: billed.orderId })).body.data;
  assert.equal(bill.order.amount, 700);
  assert.equal(bill.order.method, 'cash');

  assert.equal((await app.fn(admin, 'refundOrder', { orderId: billed.orderId })).status, 200);
  assert.equal((await app.get(student, `enrollments/${student.id}_c1`)).body.data, null);
});

test('parents link to a child with a code and see only that child', async () => {
  const { app, admin, student } = await school();
  app.env.PARENTS = 'true';
  const parent = (await app.call('POST', '/auth/sign-up', { json: { email: 'mum@s.test', name: 'Mum', role: 'parent', key: key('password-1') } })).body;
  assert.equal(parent.user.role, 'parent');
  const p = { token: parent.token, id: parent.user.uid };
  assert.equal((await app.fn(p, 'overview', { studentId: student.id })).status, 403);
  const { code } = (await app.fn(student, 'parentCode', {})).body.data;
  assert.equal((await app.fn(p, 'linkChild', { code })).status, 200);
  const seen = await app.fn(p, 'overview', { studentId: student.id });
  assert.equal(seen.status, 200, JSON.stringify(seen.body));
  assert.equal(seen.body.data.student.email, 'kid@s.test');

  // A parent pays the child's fee; the record stays with the child, both can see the bill
  await app.set(admin, 'fees/f9', { userId: student.id, title: 'Term fee', amount: 300, status: 'due' });
  assert.equal((await app.fn(p, 'createOrder', { kind: 'course', refId: 'c1' })).status, 403);
  const order = (await app.fn(p, 'createOrder', { kind: 'fee', refId: 'f9' })).body.data;
  assert.equal((await app.fn(p, 'confirmTestPayment', { orderId: order.orderId })).status, 200);
  assert.equal((await app.get(student, 'fees/f9')).body.data.status, 'paid');
  assert.equal((await app.fn(p, 'invoice', { orderId: order.orderId })).status, 200);
  assert.equal((await app.fn(student, 'invoice', { orderId: order.orderId })).body.data.order.paidByName, 'Mum');
  assert.equal((await app.set(p, `enrollments/${p.id}_c1`, { userId: p.id, courseId: 'c1', source: 'free' })).status, 403);
});

test('chat: course group and direct messages stay private', async () => {
  const { app, admin, faculty, student } = await school();
  const outsider = await app.account('out@s.test');
  assert.equal((await app.fn(student, 'chatSend', { room: 'course:c1', text: 'hi' })).status, 403);
  await app.fn(admin, 'addStudent', { email: 'kid@s.test', billing: 'none', items: [{ kind: 'course', refId: 'c1' }] });
  assert.equal((await app.fn(student, 'chatSend', { room: 'course:c1', text: 'hi all' })).status, 200);
  assert.equal((await app.fn(outsider, 'chatMessages', { room: 'course:c1' })).status, 403);

  const dm = `dm:${student.id}:${faculty.id}`;
  assert.equal((await app.fn(student, 'chatSend', { room: dm, text: 'a doubt' })).status, 200);
  assert.equal((await app.fn(outsider, 'chatMessages', { room: dm })).status, 403);
  assert.equal((await app.fn(student, 'chatSend', { room: `dm:${student.id}:${outsider.id}`, text: 'x' })).status, 404);

  const rooms = (await app.fn(faculty, 'chatRooms', {})).body.data.rooms;
  assert.equal(rooms.find((r) => r.id === dm).unread, 1);
  assert.equal((await app.fn(faculty, 'feed', {})).body.data.unreadChat, 1);
  assert.equal((await app.fn(faculty, 'chatMessages', { room: dm })).body.data.messages.length, 1);
  assert.equal((await app.fn(faculty, 'feed', {})).body.data.unreadChat, 0);

  // The teacher answers, and the student is told
  const reply = await app.fn(faculty, 'chatSend', { room: dm, text: 'an answer' });
  assert.equal(reply.status, 200, JSON.stringify(reply.body));
  const told = app.db.prepare('SELECT link FROM notices WHERE user_id = ?').all(student.id).map((n) => n.link);
  assert.ok(told.includes(`/student/chat?room=${dm}`));
});

test('teachers manage only their own courses; announcements reach the right people', async () => {
  const { app, admin, faculty, other, student } = await school();
  assert.equal((await app.set(faculty, 'courses/mine', { title: 'Mine', status: 'published', price: 0 })).status, 200);
  assert.equal((await app.set(other, 'courses/mine', { title: 'Taken' }, true)).status, 403);
  assert.equal((await app.set(other, 'courses/mine/lessons/x', { title: 'x' })).status, 403);
  assert.equal((await app.set(faculty, 'courses/mine/lessons/x', { title: 'x' })).status, 200);
  assert.equal((await app.set(faculty, 'courses/c1', { title: 'Taken' }, true)).status, 403);
  assert.equal((await app.set(faculty, 'courses/mine', { ownerId: other.id }, true)).status, 200);
  assert.equal((await app.get(admin, 'courses/mine')).body.data.ownerId, faculty.id);

  await app.set(admin, 'announcements/a1', { title: 'For everyone', audience: 'all' });
  await app.set(admin, 'announcements/a2', { title: 'For physics', audience: 'course:c1' });
  assert.deepEqual((await app.fn(student, 'feed', {})).body.data.announcements.map((a) => a.id), ['a1']);
  assert.equal((await app.set(student, 'announcements/a3', { title: 'spam' })).status, 403);
  assert.ok((await app.fn(admin, 'auditLog', {})).body.data.rows.length > 3);
});

test('fees, referral codes, certificates, devices and account deletion', async () => {
  const { app, admin, student } = await school();
  await app.set(admin, 'fees/f1', { userId: student.id, title: 'June instalment', amount: 500, status: 'due', dueDate: '2027-06-01' });
  const order = (await app.fn(student, 'createOrder', { kind: 'fee', refId: 'f1' })).body.data;
  assert.equal(order.amount, 500);
  assert.equal((await app.fn(student, 'confirmTestPayment', { orderId: order.orderId })).status, 200);
  assert.equal((await app.get(student, 'fees/f1')).body.data.status, 'paid');

  await app.set(admin, 'settings/site', { referralPercent: 10 });
  const friend = (await app.call('POST', '/auth/sign-up', { json: { email: 'friend@s.test', name: 'F', key: key('password-1') } })).body;
  const f = { token: friend.token, id: friend.user.uid };
  const refCode = (await app.call('GET', '/auth/me', { token: f.token })).body.user.refCode;
  const price = await app.fn(student, 'previewPrice', { kind: 'course', refId: 'c1', couponCode: refCode });
  assert.equal(price.status, 400, 'student already bought something');
  const first = await app.fn(f, 'previewPrice', { kind: 'course', refId: 'c1', couponCode: refCode });
  assert.equal(first.status, 404, 'cannot use your own code');

  await app.fn(admin, 'addStudent', { email: 'kid@s.test', billing: 'none', items: [{ kind: 'course', refId: 'c1' }] });
  assert.equal((await app.fn(student, 'claimCertificate', { courseId: 'c1' })).status, 400);
  await app.set(student, `progress/${student.id}_c1`, { userId: student.id, courseId: 'c1', completed: { l1: true } });
  const cert = (await app.fn(student, 'claimCertificate', { courseId: 'c1' })).body.data;
  assert.equal((await app.fn(null, 'verifyCertificate', { code: cert.code })).body.data.valid, true);

  // Only two devices at once
  const login = () => app.call('POST', '/auth/login', { json: { email: 'kid@s.test', key: key('password-1') } });
  await login();
  await login();
  assert.equal((await app.call('GET', '/auth/me', { token: student.token })).body.user, null);
  const now = (await login()).body.token;
  assert.equal((await app.call('GET', '/auth/sessions', { token: now })).body.sessions.length, 2);

  assert.equal((await app.call('POST', '/auth/delete', { token: now, json: { key: key('wrong-pass') } })).status, 401);
  assert.equal((await app.call('POST', '/auth/delete', { token: now, json: { key: key('password-1') } })).status, 200);
  assert.equal((await login()).status, 401);
});

test('recount totals every chapter, including empty ones, with test questions left out of live counts', async () => {
  const { app, faculty } = await school();
  await app.set(faculty, 'chapters/full', { name: 'Full', subject: 'physics' });
  await app.set(faculty, 'chapters/empty', { name: 'Empty', subject: 'physics', developmentCounts: { easyQuestions: 9 } });
  await app.set(faculty, 'questions/q1', { chapter: 'full', difficulty: 'Easy' });
  await app.set(faculty, 'questions/q2', { chapter: 'full', difficulty: 'easy', isTestQuestion: true });
  await app.set(faculty, 'questions/q3', { chapter: 'full', difficulty: 'Hard' });

  const check = async () => {
    const full = (await app.get(faculty, 'chapters/full')).body.data;
    assert.deepEqual(full.developmentCounts, { easyQuestions: 2, mediumQuestions: 0, hardQuestions: 1 });
    assert.deepEqual(full.productionCounts, { easyQuestions: 1, mediumQuestions: 0, hardQuestions: 1 });
    assert.equal(full.name, 'Full');
  };
  await check();
  assert.equal((await app.fn(faculty, 'calculateQuestionCount', {})).status, 200);
  await check();
  const empty = (await app.get(faculty, 'chapters/empty')).body.data;
  assert.deepEqual(empty.developmentCounts, { easyQuestions: 0, mediumQuestions: 0, hardQuestions: 0 });
});
