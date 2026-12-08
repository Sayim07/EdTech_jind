// Timed, proctored test series.
//
// The browser never receives correct answers or the question list of a test it has not started:
//   startTest      checks access, the exam window and attempt limit, then serves the questions
//   saveAnswers    autosave; also tells the browser the real deadline
//   logViolation   records tab switches and similar; submits automatically after too many
//   registerSnapshot  records a proctoring photo the browser uploaded
//   submitTest     grades with negative marking and returns the report
//   testReport     score, rank, percentile and chapter-wise breakdown

import { HttpError, sha256 } from '../http.js';
import { getDoc, getMany, newId, putStatement, queryDocs, setDoc, updateDoc } from '../store.js';
import { can, isTeacher } from '../roles.js';
import { gradeAnswer } from '../grading.js';
import { hasCourse, hasLesson, hasSeriesGrant } from '../access.js';
import { sendMail, siteLink } from '../mail.js';
import { shuffle } from './exam.js';

/** Late submissions within this window still count (network delay) */
const GRACE_MS = 8000;

function requireUser(app) {
  if (!app.user) throw new HttpError(401, 'Please log in to take a test.');
  return app.user;
}

/** Same order every time for the same attempt, so a resumed test looks identical. */
async function stableShuffle(list, seed) {
  const keyed = await Promise.all(list.map(async (item) => ({ item, key: await sha256(seed + String(item.id ?? item)) })));
  return keyed.sort((a, b) => a.key.localeCompare(b.key)).map((k) => k.item);
}

async function loadTest(env, seriesId, testId, staff) {
  if (!seriesId || !testId) throw new HttpError(400, 'seriesId and testId are required.');
  const [series, test] = await Promise.all([getDoc(env, `testSeries/${seriesId}`), getDoc(env, `testSeries/${seriesId}/tests/${testId}`)]);
  if (!series || !test) throw new HttpError(404, 'This test does not exist.');
  if (series.status !== 'published' && !staff) throw new HttpError(404, 'This test is not available.');
  return { series: { ...series, id: seriesId }, test: { ...test, id: testId } };
}

async function hasAccess(env, { uid, seriesId, testId, test, courseId, staff }) {
  if (staff || test.isFreePreview) return true;
  if (await hasSeriesGrant(env, uid, seriesId)) return true;
  // A test placed inside a course the student has joined
  if (courseId && (await hasCourse(env, uid, courseId))) {
    const lessons = await queryDocs(env, `courses/${courseId}/content`, { where: [['testId', '==', testId]], limit: 5 });
    for (const lesson of lessons) if (await hasLesson(env, uid, courseId, lesson.id)) return true;
  }
  return false;
}

async function publicQuestion(q, seed) {
  const out = { id: q.id, type: q.type, question: q.question, subject: q.subject || null };
  if (q.type === 'MCQ' || q.type === 'MSQ') out.options = await stableShuffle(q.options || [], seed + q.id);
  if (q.type === 'Numerical') out.decimalPrecision = q.decimalPrecision ?? 0;
  return out;
}

async function loadAttempt(app, attemptId, token) {
  const user = requireUser(app);
  if (!attemptId) throw new HttpError(400, 'attemptId is required.');
  const data = await getDoc(app.env, `testAttempts/${attemptId}`);
  if (!data || data.userId !== user.id) throw new HttpError(404, 'Attempt not found.');
  const attempt = { ...data, id: attemptId };
  if (attempt.status !== 'in_progress') return { attempt, closed: true };
  // Opened in another tab or device since: only the newest session may continue
  if (!token || (await sha256(token)) !== attempt.sessionHash) throw new HttpError(409, 'session-replaced', 'aborted');
  return { attempt, closed: false };
}

// ------------------------------------------------------------ grading

async function finalize(app, attempt, status) {
  const { env } = app;
  const byId = await getMany(env, 'questions', attempt.questionIds);
  const test = (await getDoc(env, `testSeries/${attempt.seriesId}/tests/${attempt.testId}`)) || {};
  const marksCorrect = Number(test.marksCorrect ?? 4);
  const marksWrong = Number(test.marksWrong ?? 1);

  const totals = { score: 0, correct: 0, wrong: 0, skipped: 0 };
  const results = [];
  for (const id of attempt.questionIds) {
    const q = byId.get(id);
    if (!q) continue;
    const answer = attempt.answers?.[id] ?? null;
    const verdict = gradeAnswer(q, answer);
    const marks = verdict === true ? marksCorrect : verdict === false ? -marksWrong : 0;
    totals[verdict === true ? 'correct' : verdict === false ? 'wrong' : 'skipped'] += 1;
    totals.score += marks;
    results.push({
      questionId: id,
      isCorrect: verdict,
      skipped: verdict === null,
      marks,
      answer,
      correctAnswer: q.correctAnswer ?? null,
      hint: q.hint || '',
      question: q.question || '',
      type: q.type || '',
      options: q.options || [],
      chapter: q.chapter || '',
      topic: q.topic || '',
      subject: q.subject || '',
      solution: q.solution || '',
      solutionVideo: q.solutionVideo || '',
      timeSec: attempt.timings?.[id] ?? null,
    });
  }

  const now = Date.now();
  const done = {
    ...attempt,
    ...totals,
    status,
    submittedAt: now,
    timeTakenSec: Math.max(0, Math.round((Math.min(now, attempt.deadlineAt) - attempt.startedAt) / 1000)),
    maxScore: results.length * marksCorrect,
    results,
  };
  const { id, ...toSave } = done;
  await putStatement(env, `testAttempts/${id}`, toSave).run();

  sendMail(app, {
    to: done.userEmail,
    name: done.userName,
    subject: `Result: ${done.testTitle}`,
    message: `You scored ${done.score} out of ${done.maxScore} (${done.correct} correct, ${done.wrong} wrong, ${done.skipped} skipped).`,
    link: siteLink(env, app.request, `/student/test-report/${id}`),
  });
  return done;
}

async function buildReport(env, attempt) {
  // Only the three fields needed, so a popular test does not exhaust the time allowed
  const { results: rows } = await env.DB.prepare(
    `SELECT json_extract(data, '$.userId') AS userId, json_extract(data, '$.score') AS score FROM docs
      WHERE collection = 'testAttempts' AND json_extract(data, '$.testId') = ? AND json_extract(data, '$.status') != 'in_progress'`,
  )
    .bind(attempt.testId)
    .all();

  // Each student counts once, with their best score
  const best = new Map();
  rows.forEach((a) => {
    if (typeof a.score === 'number' && (!best.has(a.userId) || a.score > best.get(a.userId))) best.set(a.userId, a.score);
  });
  // Compare with every OTHER student's best score, so a retake never ranks you against yourself
  const others = [...best].filter(([uid]) => uid !== attempt.userId).map(([, score]) => score);
  const myBest = Math.max(best.get(attempt.userId) ?? attempt.score, attempt.score);
  const total = others.length + 1;
  const scores = [...others, myBest];

  const groups = new Map();
  (attempt.results || []).forEach((r) => {
    const key = r.chapter || 'other';
    const g = groups.get(key) || { chapter: key, total: 0, correct: 0, wrong: 0, skipped: 0, marks: 0 };
    g.total += 1;
    if (r.isCorrect === true) g.correct += 1;
    else if (r.isCorrect === false) g.wrong += 1;
    else g.skipped += 1;
    g.marks += r.marks;
    groups.set(key, g);
  });
  const names = await getMany(env, 'chapters', [...groups.keys()].filter((k) => k !== 'other'));

  // Never send the session hash to the browser
  const { sessionHash, ...safe } = attempt;
  void sessionHash;
  return {
    attempt: safe,
    rank: 1 + others.filter((s) => s > attempt.score).length,
    totalStudents: total,
    percentile: total > 1 ? Math.round((others.filter((s) => s < attempt.score).length / (total - 1)) * 100) : null,
    average: Math.round((scores.reduce((a, b) => a + b, 0) / total) * 100) / 100,
    topper: Math.max(...scores),
    chapters: [...groups.values()].map((g) => ({ ...g, name: names.get(g.chapter)?.name || 'Other' })),
  };
}

// ---------------------------------------------------------- functions

export async function startTest(app, data) {
  const user = requireUser(app);
  const { env } = app;
  const staff = isTeacher(user);
  const { seriesId, testId, courseId, selfiePath, idPath, devBypass } = data;
  const now = Date.now();
  const { series, test } = await loadTest(env, seriesId, testId, staff);

  const mine = await queryDocs(env, 'testAttempts', { where: [['userId', '==', user.id], ['testId', '==', testId]] });

  // Pick up an unfinished attempt, or close it if its time has run out
  let current = mine.find((a) => a.data.status === 'in_progress');
  if (current && now > current.data.deadlineAt + GRACE_MS) {
    await finalize(app, { ...current.data, id: current.id }, 'auto_submitted');
    current = undefined;
  }

  const sessionToken = crypto.randomUUID();
  const sessionHash = await sha256(sessionToken);
  let attempt;

  if (current) {
    attempt = { ...current.data, id: current.id };
    await updateDoc(env, `testAttempts/${current.id}`, { sessionHash });
  } else {
    if (!(await hasAccess(env, { uid: user.id, seriesId, testId, test, courseId, staff }))) {
      throw new HttpError(403, 'Join this test series to take this test.');
    }
    if (test.availableFrom && now < test.availableFrom) throw new HttpError(400, 'This test has not opened yet.', 'failed-precondition');
    if (test.availableUntil && now > test.availableUntil) throw new HttpError(400, 'The window for this test has closed.', 'failed-precondition');
    if (mine.length >= (test.attemptsAllowed || 1) && !staff) throw new HttpError(429, 'You have used all attempts for this test.');

    const proctored = Boolean(series.proctored) && !staff;
    const bypass = devBypass === true && env.DEV === 'true';
    if (proctored && !bypass) {
      const mineFile = async (p) => typeof p === 'string' && p.startsWith(`proctoring/${user.id}/`) && (await app.fileExists(p));
      // The selfie is always needed; the ID card photo only when the admin turned it on for this test
      if (!(await mineFile(selfiePath)) || (test.requireId && !(await mineFile(idPath)))) {
        throw new HttpError(400, test.requireId ? 'Complete the camera check (selfie and ID photo) first.' : 'Take your selfie first.', 'failed-precondition');
      }
    }

    const ids = (await getDoc(env, `testSeries/${seriesId}/paper/${testId}`))?.questionIds || [];
    if (!ids.length) throw new HttpError(400, 'This test has no questions yet.', 'failed-precondition');

    attempt = {
      id: newId(),
      userId: user.id,
      userName: user.name || null,
      userEmail: user.email || null,
      seriesId,
      seriesTitle: series.title,
      testId,
      testTitle: test.title,
      status: 'in_progress',
      proctored,
      startedAt: now,
      deadlineAt: now + Number(test.durationMin) * 60000,
      questionIds: shuffle(ids),
      answers: {},
      violations: [],
      photos: [],
      selfiePath: selfiePath || null,
      idPath: idPath || null,
      decision: 'pending',
      sessionHash,
    };
    const { id, ...toSave } = attempt;
    await setDoc(env, `testAttempts/${id}`, toSave);
  }

  const byId = await getMany(env, 'questions', attempt.questionIds);
  const questions = await Promise.all(
    attempt.questionIds.filter((qid) => byId.has(qid)).map((qid) => publicQuestion({ ...byId.get(qid), id: qid }, attempt.id)),
  );

  return {
    attemptId: attempt.id,
    sessionToken,
    serverNow: Date.now(),
    startedAt: attempt.startedAt,
    deadlineAt: attempt.deadlineAt,
    proctored: attempt.proctored,
    maxViolations: series.maxViolations || 5,
    violations: (attempt.violations || []).length,
    title: test.title,
    seriesTitle: series.title,
    marksCorrect: test.marksCorrect,
    marksWrong: test.marksWrong,
    answers: attempt.answers || {},
    timings: attempt.timings || {},
    questions,
  };
}

const onlyMine = (attempt, answers) => Object.fromEntries(Object.entries(answers || {}).filter(([qid]) => attempt.questionIds.includes(qid)));

/** Seconds spent on each question, as counted by the browser: for the report only, never for marks. */
const seconds = (attempt, timings) =>
  Object.fromEntries(Object.entries(onlyMine(attempt, timings)).map(([id, v]) => [id, Math.min(86400, Math.max(0, Math.round(Number(v) || 0)))]));

export async function saveAnswers(app, { attemptId, sessionToken, answers, timings }) {
  const { attempt, closed } = await loadAttempt(app, attemptId, sessionToken);
  if (closed) return { closed: true, serverNow: Date.now() };
  if (Date.now() > attempt.deadlineAt + GRACE_MS) return { closed: true, expired: true, serverNow: Date.now() };
  const { id, ...saved } = attempt;
  await putStatement(app.env, `testAttempts/${id}`, { ...saved, answers: onlyMine(attempt, answers), timings: seconds(attempt, timings || attempt.timings) }).run();
  return { ok: true, serverNow: Date.now(), deadlineAt: attempt.deadlineAt };
}

export async function logViolation(app, { attemptId, sessionToken, type }) {
  const { attempt, closed } = await loadAttempt(app, attemptId, sessionToken);
  if (closed) return { count: (attempt.violations || []).length, autoSubmitted: true };

  const violations = [...(attempt.violations || []), { type: String(type || 'unknown').slice(0, 40), at: Date.now() }];
  await updateDoc(app.env, `testAttempts/${attempt.id}`, { violations });
  const series = await getDoc(app.env, `testSeries/${attempt.seriesId}`);
  const max = series?.maxViolations || 5;

  if (attempt.proctored && violations.length >= max) {
    const done = await finalize(app, { ...attempt, violations }, 'auto_submitted');
    return { count: violations.length, autoSubmitted: true, report: await buildReport(app.env, done) };
  }
  return { count: violations.length, autoSubmitted: false, max };
}

export async function registerSnapshot(app, { attemptId, sessionToken, path }) {
  const { attempt, closed } = await loadAttempt(app, attemptId, sessionToken);
  if (closed) return { ok: false };
  if (typeof path !== 'string' || !path.startsWith(`proctoring/${attempt.userId}/${attempt.id}/`)) throw new HttpError(400, 'Bad photo path.');
  await updateDoc(app.env, `testAttempts/${attempt.id}`, { photos: [...new Set([...(attempt.photos || []), path])] });
  return { ok: true };
}

export async function submitTest(app, { attemptId, sessionToken, answers, timings }) {
  const { attempt, closed } = await loadAttempt(app, attemptId, sessionToken);
  let done = attempt;
  if (!closed) {
    // Answers sent with the final click count only if they arrive in time
    const inTime = answers && Date.now() <= attempt.deadlineAt + GRACE_MS;
    done = await finalize(app, { ...attempt, answers: inTime ? onlyMine(attempt, answers) : attempt.answers || {}, timings: seconds(attempt, timings || attempt.timings) }, 'submitted');
  }
  return buildReport(app.env, done);
}

export async function testReport(app, { attemptId }) {
  const user = requireUser(app);
  const data = await getDoc(app.env, `testAttempts/${String(attemptId || '-')}`);
  if (!data || (data.userId !== user.id && !can(user, 'proctoring') && !can(user, 'courses'))) throw new HttpError(404, 'Report not found.');
  if (data.status === 'in_progress') throw new HttpError(400, 'This test is still in progress.', 'failed-precondition');
  return buildReport(app.env, { ...data, id: attemptId });
}
