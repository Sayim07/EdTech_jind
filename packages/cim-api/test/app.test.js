import test from 'node:test';
import assert from 'node:assert/strict';
import { key, startApp } from './helpers.mjs';

async function school() {
  const app = startApp();
  const admin = await app.account('admin@t.test', 'admin');
  const faculty = await app.account('faculty@t.test', 'faculty');
  const dev = await app.account('dev@t.test', 'developer');
  const student = await app.account('student@t.test');
  const other = await app.account('other@t.test');

  await app.set(admin, 'chapters/ch1', { subject: 'physics', name: 'Motion' });
  for (const [i, difficulty] of ['easy', 'Easy', 'medium'].entries()) {
    await app.set(admin, `questions/q${i + 1}`, {
      subject: 'physics', chapter: 'ch1', difficulty, type: 'MCQ', question: `<p>Projectile ${i + 1}</p>`,
      options: [{ id: 'option1', value: 'a' }, { id: 'option2', value: 'b' }], correctAnswer: 'option2', isTestQuestion: false,
    });
  }
  return { app, admin, faculty, dev, student, other };
}

test('accounts: sign up, log in, wrong password, reset', async () => {
  const app = startApp();
  await app.account('riya@t.test');
  assert.equal((await app.call('POST', '/auth/sign-up', { json: { email: 'RIYA@t.test', key: key('x-password') } })).body.code, 'auth/email-already-in-use');
  assert.equal((await app.call('POST', '/auth/login', { json: { email: 'riya@t.test', key: key('wrong-pass') } })).status, 401);
  const ok = await app.call('POST', '/auth/login', { json: { email: 'riya@t.test', key: key('password-1') } });
  assert.equal(ok.body.user.role, 'student');
  assert.equal((await app.call('GET', '/auth/me', { token: ok.body.token })).body.user.email, 'riya@t.test');

  const logged = [];
  const log = console.log;
  console.log = (text) => logged.push(text);
  assert.equal((await app.call('POST', '/auth/forgot', { json: { email: 'riya@t.test' } })).status, 200);
  await app.settle();
  console.log = log;
  const token = logged.join('\n').match(/token=([0-9a-f]+)/)[1];
  assert.equal((await app.call('POST', '/auth/reset', { json: { token, key: key('new-password') } })).status, 200);
  assert.equal((await app.call('POST', '/auth/reset', { json: { token, key: key('again-password') } })).status, 400);
  assert.equal((await app.call('GET', '/auth/me', { token: ok.body.token })).body.user, null, 'old sessions end');
  assert.equal((await app.call('POST', '/auth/login', { json: { email: 'riya@t.test', key: key('new-password') } })).status, 200);
});

test('question bank: counts, roles, and answers hidden from students', async () => {
  const { app, admin, faculty, dev, student } = await school();
  const chapter = (await app.get(null, 'chapters/ch1')).body.data;
  assert.deepEqual(chapter.productionCounts, { easyQuestions: 2, mediumQuestions: 1, hardQuestions: 0 });

  for (const staff of [admin, faculty, dev]) assert.equal((await app.query(staff, 'questions')).body.docs.length, 3);
  assert.equal((await app.query(student, 'questions')).status, 403);
  assert.equal((await app.get(student, 'questions/q1')).status, 403);
  assert.equal((await app.query(null, 'questions', { where: [['__id__', 'in', ['q1']]] })).status, 401);
  assert.equal((await app.set(student, 'questions/q1', { question: 'hacked' })).status, 403);
  assert.equal((await app.call('GET', '/search?q=Projectile', { token: student.token })).status, 403);
  assert.equal((await app.call('GET', '/search?q=Projectile', { token: faculty.token })).body.results.length, 3);

  const exam = (await app.fn(student, 'startExam', { chapter: 'ch1', difficulty: 'Easy', questions: 10 })).body.data;
  assert.equal(exam.length, 2);
  assert.equal(exam[0].correctAnswer, undefined);
  const done = (await app.fn(student, 'completeExam', { answers: { q1: 'q1-option2', q2: 'q2-option1' }, chapter: 'ch1' })).body.data;
  assert.equal(done.score, 1);
  const mine = (await app.query(student, 'questions', { where: [['__id__', 'in', ['q1', 'q2', 'q3']]] })).body.docs;
  assert.deepEqual(mine.map((d) => d.id), ['q1', 'q2'], 'only questions already attempted');
  assert.equal((await app.query(student, 'results', { where: [['userId', '==', student.id]] })).body.docs.length, 1);
  assert.equal((await app.query(student, 'results')).status, 403);

  await app.write(admin, [{ type: 'delete', path: 'questions/q3' }]);
  assert.equal((await app.get(null, 'chapters/ch1')).body.data.productionCounts.mediumQuestions, 0);
});

test('faculty teach but cannot touch money or accounts', async () => {
  const { app, admin, faculty, student } = await school();
  assert.equal((await app.set(faculty, 'courses/c1', { title: 'C', status: 'draft', price: 10 })).status, 200);
  assert.equal((await app.set(faculty, 'coupons/FREE', { value: 100 })).status, 403);
  assert.equal((await app.query(faculty, 'orders')).status, 403);
  assert.equal((await app.query(faculty, 'users')).status, 403);
  assert.equal((await app.fn(faculty, 'grantAdmin', { userId: student.id, role: 'admin' })).status, 403);
  assert.equal((await app.set(student, `users/${student.id}`, { name: 'S', role: 'admin' }, true)).status, 200);
  assert.equal((await app.get(student, `users/${student.id}`)).body.data.role, 'student', 'role cannot be self-assigned');
  assert.equal((await app.fn(admin, 'grantAdmin', { userId: student.id, role: 'faculty' })).status, 200);
  assert.equal((await app.call('GET', '/auth/me', { token: student.token })).body.user.role, 'faculty');
});

test('courses: free joining, locked content and files, assignments', async () => {
  const { app, admin, student, other } = await school();
  await app.set(admin, 'courses/free', { title: 'Free', status: 'published', price: 0 });
  await app.set(admin, 'courses/paid', { title: 'Paid', status: 'published', price: 500 });
  await app.set(admin, 'courses/draft', { title: 'Draft', status: 'draft', price: 0 });
  await app.set(admin, 'courses/free/lessons/l1', { title: 'L1', type: 'pdf' });
  await app.set(admin, 'courses/free/content/l1', { pdfPath: 'courses/free/l1/a.pdf' });
  const upload = await app.call('PUT', '/files/courses/free/l1/a.pdf', { token: admin.token, raw: '%PDF', headers: { 'Content-Type': 'application/pdf' } });
  assert.equal(upload.status, 200);

  assert.equal((await app.query(null, 'courses')).body.docs.length, 2, 'drafts are hidden');
  assert.equal((await app.get(student, 'courses/free/content/l1')).status, 403);
  assert.equal((await app.call('GET', '/files/courses/free/l1/a.pdf', { token: student.token })).status, 403);

  const join = (who, course) => app.set(who, `enrollments/${who.id}_${course}`, { userId: who.id, courseId: course, source: 'free' });
  assert.equal((await join(student, 'paid')).status, 403);
  assert.equal((await join(student, 'draft')).status, 403);
  assert.equal((await join(student, 'free')).status, 200);
  assert.equal((await app.get(student, 'courses/free/content/l1')).status, 200);
  assert.equal((await app.call('GET', '/files/courses/free/l1/a.pdf', { token: student.token })).body, '%PDF');
  assert.equal((await app.call('GET', '/files/courses/free/l1/a.pdf', { token: other.token })).status, 403);

  // A student gets no link to a document; staff still do
  const asked = { path: 'courses/free/l1/a.pdf' };
  assert.equal((await app.call('POST', '/files-url', { token: student.token, json: asked })).status, 403);
  const link = (await app.call('POST', '/files-url', { token: admin.token, json: asked })).body.url;
  const signed = link.slice(link.indexOf('/api') + 4);
  assert.equal((await app.call('GET', signed)).status, 200);
  assert.equal((await app.call('GET', signed.replace('a.pdf', 'b.pdf'))).status, 403);

  const sub = `submissions/${student.id}_l9`;
  const work = { userId: student.id, courseId: 'free', lessonId: 'l9', status: 'submitted' };
  assert.equal((await app.set(student, sub, { ...work, marks: 100 })).status, 403);
  assert.equal((await app.set(student, sub, work)).status, 200);
  assert.equal((await app.set(admin, sub, { status: 'graded', marks: 8 }, true)).status, 200);
  assert.equal((await app.set(student, sub, work)).status, 403, 'graded work is final');
  assert.equal((await app.get(other, sub)).status, 403);
});

test('proctored test series: join, take, negative marking, report', async () => {
  const { app, admin, student, other } = await school();
  await app.set(admin, 'testSeries/s1', { title: 'S', status: 'published', price: 0, proctored: true, maxViolations: 2 });
  await app.set(admin, 'testSeries/s1/tests/t1', { title: 'T', durationMin: 10, marksCorrect: 4, marksWrong: 1, attemptsAllowed: 1 });
  await app.set(admin, 'testSeries/s1/paper/t1', { questionIds: ['q1', 'q2', 'q3'] });

  assert.equal((await app.get(student, 'testSeries/s1/paper/t1')).status, 403);
  assert.equal((await app.fn(student, 'startTest', { seriesId: 's1', testId: 't1', devBypass: true })).status, 403);
  await app.set(student, `seriesAccess/${student.id}_s1`, { userId: student.id, seriesId: 's1', source: 'free' });
  assert.equal((await app.fn(student, 'startTest', { seriesId: 's1', testId: 't1' })).status, 400, 'selfie needed');

  const selfiePath = `proctoring/${student.id}/setup/selfie.jpg`;
  await app.call('PUT', `/files/${selfiePath}`, { token: student.token, raw: 'jpg', headers: { 'Content-Type': 'image/jpeg' } });
  const session = (await app.fn(student, 'startTest', { seriesId: 's1', testId: 't1', selfiePath })).body.data;
  assert.equal(session.questions.length, 3);
  assert.equal(session.questions[0].correctAnswer, undefined);
  const base = { attemptId: session.attemptId, sessionToken: session.sessionToken };
  assert.equal((await app.fn(student, 'saveAnswers', { ...base, sessionToken: 'x' })).body.error, 'session-replaced');
  assert.equal((await app.fn(other, 'saveAnswers', base)).status, 404);
  assert.equal((await app.get(student, `testAttempts/${session.attemptId}`)).body.data.sessionHash, undefined);

  const report = (await app.fn(student, 'submitTest', { ...base, answers: { q1: 'option2', q2: 'option1' } })).body.data;
  assert.deepEqual([report.attempt.score, report.attempt.correct, report.attempt.wrong, report.attempt.skipped], [3, 1, 1, 1]);
  assert.equal(report.rank, 1);
  assert.equal(report.chapters[0].name, 'Motion');
  assert.equal((await app.fn(student, 'startTest', { seriesId: 's1', testId: 't1', selfiePath })).status, 429, 'attempts used');
  assert.equal((await app.fn(other, 'testReport', { attemptId: session.attemptId })).status, 404);
});

test('buying: coupon, test payment, bundle', async () => {
  const { app, admin, student } = await school();
  await app.set(admin, 'courses/c', { title: 'Course', status: 'published', price: 1000 });
  await app.set(admin, 'testSeries/s', { title: 'Series', status: 'published', price: 500 });
  await app.set(admin, 'bundles/b', { title: 'Both', status: 'published', price: 1200, items: [{ kind: 'course', refId: 'c', title: 'Course' }, { kind: 'series', refId: 's', title: 'Series' }] });
  await app.set(admin, 'coupons/TEN', { type: 'percent', value: 10, active: true, used: 0 });

  assert.equal((await app.fn(student, 'previewPrice', { kind: 'bundle', refId: 'b', couponCode: 'ten' })).body.data.amount, 1080);
  const order = (await app.fn(student, 'createOrder', { kind: 'bundle', refId: 'b', couponCode: 'TEN' })).body.data;
  assert.equal(order.gateway, 'test');
  assert.equal((await app.get(student, `enrollments/${student.id}_c`)).body.data, null);
  await app.fn(student, 'confirmTestPayment', { orderId: order.orderId });
  await app.fn(student, 'confirmTestPayment', { orderId: order.orderId });
  assert.equal((await app.get(student, `enrollments/${student.id}_c`)).body.data.courseId, 'c');
  assert.equal((await app.get(student, `seriesAccess/${student.id}_s`)).body.data.source, 'bundle');
  assert.equal((await app.get(admin, 'coupons/TEN')).body.data.used, 1, 'paid twice counts once');
  assert.equal((await app.fn(student, 'createOrder', { kind: 'bundle', refId: 'b' })).status, 409);
  assert.equal((await app.set(student, `orders/${order.orderId}`, { amount: 0 }, true)).status, 403);
});

test('contact form and uploads are limited', async () => {
  const { app, student } = await school();
  assert.equal((await app.set(null, 'contacts/m1', { name: 'A', message: 'hi' })).status, 200);
  assert.equal((await app.set(null, 'contacts/m2', { message: 'hi', role: 'admin' })).status, 401);
  assert.equal((await app.query(student, 'contacts')).status, 403);
  const html = await app.call('PUT', `/files/profiles/${student.id}/x.html`, { token: student.token, raw: '<script>', headers: { 'Content-Type': 'text/html' } });
  assert.equal(html.status, 400);
  assert.equal((await app.call('PUT', '/files/courses/c/x.pdf', { token: student.token, raw: 'x' })).status, 403);
});
