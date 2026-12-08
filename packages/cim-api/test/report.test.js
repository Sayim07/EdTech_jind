import test from 'node:test';
import assert from 'node:assert/strict';
import { startApp } from './helpers.mjs';

test('a reported question reaches every teacher and admin once', async () => {
  const app = startApp();
  const admin = await app.account('boss@a.test', 'admin');
  const setter = await app.account('setter@a.test', 'faculty');
  const other = await app.account('other@a.test', 'faculty');
  const student = await app.account('kid@a.test');
  await app.set(admin, 'questions/q1', { question: '2+2?', subject: 'mathematics', chapter: 'sums' });

  assert.equal((await app.fn(student, 'reportQuestion', { questionId: 'q1', message: '' })).status, 400);
  assert.equal((await app.fn(student, 'reportQuestion', { questionId: 'nope', message: 'wrong' })).status, 404);
  assert.equal((await app.fn(student, 'reportQuestion', { questionId: 'q1', message: 'Wrong answer' })).status, 200);
  assert.equal((await app.fn(student, 'reportQuestion', { questionId: 'q1', message: 'Wrong answer, B is right' })).status, 200);

  for (const who of [admin, setter, other]) {
    const { notices } = (await app.fn(who, 'feed', {})).body.data;
    assert.equal(notices.length, 1);
    assert.match(notices[0].body, /q1/);
    assert.match(notices[0].link, /^\/(admin|faculty)\/feedbacks$/);
  }
  assert.equal((await app.fn(student, 'feed', {})).body.data.notices.length, 0);

  const list = await app.query(setter, 'feedbacks');
  assert.equal(list.body.docs.length, 1);
  assert.equal(list.body.docs[0].data.feedback, 'Wrong answer, B is right');
});

test('a visitor can report with an email, without overwriting a student', async () => {
  const app = startApp();
  const admin = await app.account('boss@a.test', 'admin');
  const student = await app.account('kid@a.test');
  await app.set(admin, 'questions/q1', { question: '2+2?' });
  await app.fn(student, 'reportQuestion', { questionId: 'q1', message: 'Typo here' });

  assert.equal((await app.fn(null, 'reportQuestion', { questionId: 'q1', message: 'spam' })).status, 400);
  assert.equal((await app.fn(null, 'reportQuestion', { questionId: 'q1', message: 'spam', email: 'kid@a.test' })).status, 200);
  const list = await app.query(admin, 'feedbacks');
  assert.deepEqual(list.body.docs.map((d) => d.data.feedback).sort(), ['Typo here', 'spam']);
});
