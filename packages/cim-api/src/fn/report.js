// "Report this question": saved for the staff, with a notification to every teacher and admin.
// No email, because the free email plan is small.
import { HttpError, rateLimit } from '../http.js';
import { getDoc, putStatement } from '../store.js';
import { noticeStatement } from '../access.js';

const HOUR = 60 * 60 * 1000;

export async function reportQuestion(app, { questionId, message, email }) {
  const { env, user, request } = app;
  const id = String(questionId || '');
  if (!/^[\w-]{1,64}$/.test(id)) throw new HttpError(400, 'Unknown question.');
  const text = String(message || '').trim().slice(0, 1000);
  if (text.length < 3) throw new HttpError(400, 'Tell us what is wrong with the question.');
  // Free practice works without an account, so a visitor leaves an email instead
  const from = (user?.email || String(email || '').trim().toLowerCase()).slice(0, 160);
  if (!/^[^@\s/]+@[^@\s/]+\.[^@\s/]+$/.test(from)) throw new HttpError(400, 'Enter your email so we can reply.');

  if (user) await rateLimit(env, `report:${user.id}`, 30, HOUR);
  else {
    await rateLimit(env, `report:${request.headers.get('CF-Connecting-IP') || 'local'}`, 5, HOUR);
    await rateLimit(env, 'report:visitors', 100, 24 * HOUR);
  }
  const question = await getDoc(env, `questions/${id}`);
  if (!question) throw new HttpError(404, 'That question no longer exists.');

  // A visitor's report is kept apart, so nobody can overwrite a report by typing someone's email
  const path = user ? `feedbacks/${from}_${id}` : `feedbacks/visitor_${crypto.randomUUID()}`;
  const before = await getDoc(env, path);
  const now = Date.now();
  // A question stores its chapter as an id; staff need the name
  const chapter = question.chapter ? (await getDoc(env, `chapters/${question.chapter}`))?.name || '' : '';
  const save = putStatement(env, path, {
    email: from,
    name: user?.name || '',
    userId: user?.id || null,
    feedback: text,
    questionId: id,
    chapter,
    subject: question.subject || '',
    resolved: false,
    createdAt: now,
    updatedAt: now,
  });
  // Saying more about a report that is still open does not ring everyone's bell again
  if (before && before.resolved === false) {
    await save.run();
    return { ok: true };
  }

  const { results: staff } = await env.DB.prepare(
    `SELECT u.id, u.role FROM users u LEFT JOIN settings d ON d.key = 'disabled:' || u.id
      WHERE u.role IN ('faculty', 'admin', 'developer') AND d.key IS NULL LIMIT 100`,
  ).all();
  const about = [question.subject, chapter].filter(Boolean).join(' · ');
  await env.DB.batch([
    save,
    ...staff.map((s) =>
      noticeStatement(env, s.id, 'A question was reported', `${about ? `${about}
` : ''}${text.slice(0, 200)}
Question ID ${id}`, `/${s.role}/feedbacks`),
    ),
  ]);
  return { ok: true };
}
