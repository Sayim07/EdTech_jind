import test from 'node:test';
import assert from 'node:assert/strict';
import { toSql, transform } from '../scripts/migrate/transform.mjs';
import { key, startApp } from './helpers.mjs';

const at = new Date('2026-10-01T00:00:00Z');
const OLD = {
  User: [{ id: 'u1', email: 'Asha@T.test', name: "Asha O'Neil", role: 'STUDENT', createdAt: at }],
  Course: [{ id: 'c1', title: 'Origin of Food', description: 'd', category: 'Food History', level: 'All Levels', instructorName: 'CIM', price: 499, published: true, createdAt: at, updatedAt: at }],
  Module: [{ id: 'm1', courseId: 'c1', title: 'Origin of Fire', order: 1 }],
  Lesson: [{ id: 'l1', moduleId: 'm1', title: 'Fire', order: 1, videoUrl: 'https://youtu.be/jNQXAC9IVRw', fileUrl: 'https://f.test/forged.pptx', audioUrl: '/media/anatomy.m4a', infographicUrl: 'https://f.test/fire.png', duration: '14:20' }],
  LessonProgress: [{ userId: 'u1', lessonId: 'l1', completedAt: at }],
  Enrollment: [{ userId: 'u1', courseId: 'c1', amountPaid: 499, certificateCode: 'CIM-0123456789', completedAt: at, createdAt: at }],
  McqTest: [{ id: 't1', courseId: 'c1', title: 'Final', timeLimit: 20, allowRetakes: false, order: 1 }],
  McqQuestion: [{ id: 'q1', testId: 't1', order: 1, text: 'Pick B', options: '["a","b","",""]', correctIndex: 1 }],
  Payment: [{ id: 'p1', userId: 'u1', courseId: 'c1', gateway: 'razorpay', amount: 44900, originalAmount: 49900, discountAmount: 5000, status: 'PAID', refundedAmount: 0, createdAt: at, paidAt: at }],
};

test('migration: one old lesson becomes a lesson for each kind of media, and nothing is lost on the way', async () => {
  const result = transform(OLD);
  const doc = (path) => result.docs.find((d) => d.path === path)?.data;

  assert.deepEqual(['l1', 'l1-slides', 'l1-audio', 'l1-image'].map((id) => doc(`courses/c1/lessons/${id}`).type), ['video', 'slides', 'audio', 'image']);
  assert.equal(doc('courses/c1').lessonCount, 5);
  assert.equal(doc('courses/c1/content/l1-audio').filePath, 'courses/c1/l1-audio/anatomy.m4a');
  assert.deepEqual(Object.keys(doc('progress/u1_c1').completed), ['l1', 'l1-slides', 'l1-audio', 'l1-image']);
  assert.equal(doc('orders/p1').amount, 449);
  assert.equal(doc('questions/q1').correctAnswer, 'option2');
  assert.equal(doc('questions/q1').options.length, 2);
  assert.equal(result.files.length, 3);

  const app = startApp();
  app.db.exec(toSql(result));
  app.db.exec(toSql(result)); // running it twice is harmless

  // The moved account has no password until its owner chooses one
  assert.equal((await app.call('POST', '/auth/login', { json: { email: 'asha@t.test', key: key('anything-1') } })).status, 401);
  const user = app.db.prepare('SELECT name, password_hash FROM users WHERE id = ?').get('u1');
  assert.equal(user.name, "Asha O'Neil");
  assert.equal(user.password_hash, null);
  assert.equal((await app.fn(null, 'verifyCertificate', { code: 'CIM-0123456789' })).body.data.valid, true);
});
