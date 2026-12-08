// Everyday school features: notifications, timetable, a student's report (also shown to
// parents), leaderboard, certificates, parent links and batches.
import { HttpError, rateLimit, randomHex } from '../http.js';
import { getDoc, getMany, putStatement, queryDocs } from '../store.js';
import { can, isTeacher } from '../roles.js';
import { opens, active, auditStatement, manages, noticeStatement } from '../access.js';
import { sendMail, siteLink } from '../mail.js';

const DAY = 24 * 60 * 60 * 1000;
const IST = 5.5 * 60 * 60 * 1000;
const dayOf = (t) => new Date(t + IST).toISOString().slice(0, 10);

const needArea = (app, area) => {
  if (!can(need(app), area)) throw new HttpError(403, 'Your account does not have this area switched on.');
  return app.user;
};
/** Certificates belong to a course, so a teacher handles them only for their own. */
async function needOwnCourse(app, courseId) {
  const user = needArea(app, 'courses');
  const course = await getDoc(app.env, `courses/${courseId}`);
  if (course && !manages(user, course)) throw new HttpError(403, 'This is another teacher’s course.');
  return user;
}
const need = (app) => {
  if (!app.user) throw new HttpError(401, 'Please log in.');
  return app.user;
};
const needStaff = (app) => {
  if (!isTeacher(need(app))) throw new HttpError(403, 'Only staff can do this.');
  return app.user;
};

/** The courses and batches a student belongs to. */
async function membership(env, uid) {
  const [courses, batches] = await Promise.all([
    queryDocs(env, 'enrollments', { where: [['userId', '==', uid]], limit: 60 }),
    queryDocs(env, 'batchMembers', { where: [['userId', '==', uid]], limit: 20 }),
  ]);
  return { courses: courses.map((c) => c.data).filter(active), batches: batches.map((b) => b.data) };
}

const audiences = (m) => new Set(['all', ...m.courses.map((c) => `course:${c.courseId}`), ...m.batches.map((b) => `batch:${b.batchId}`)]);

async function myChildren(env, parentId) {
  const { results } = await env.DB.prepare(
    'SELECT u.id, u.name, u.email FROM parent_links l JOIN users u ON u.id = l.student_id WHERE l.parent_id = ? LIMIT 6',
  )
    .bind(parentId)
    .all();
  return results;
}

/** Whose records is this person asking about? Their own, their child's, or (staff) anyone's. */
async function subjectOf(app, studentId) {
  const user = need(app);
  if (!studentId || studentId === user.id) return user.id;
  if (isTeacher(user)) return studentId;
  if (user.role === 'parent' && (await myChildren(app.env, user.id)).some((c) => c.id === studentId)) return studentId;
  throw new HttpError(403, 'You cannot see this student.');
}

/** Announcements, personal notifications and the number of unread chat messages. */
export async function feed(app) {
  const user = need(app);
  const { env } = app;
  let mine = null; // staff see every announcement
  if (!isTeacher(user)) {
    const ids = user.role === 'parent' ? (await myChildren(env, user.id)).map((c) => c.id) : [user.id];
    mine = new Set(['all']);
    for (const id of ids.slice(0, 3)) audiences(await membership(env, id)).forEach((a) => mine.add(a));
  }
  const all = await queryDocs(env, 'announcements', { orderBy: [['createdAt', 'desc']], limit: 40 });
  const announcements = all.filter((a) => !mine || mine.has(a.data.audience || 'all')).map((a) => ({ ...a.data, id: a.id }));
  const notices = await env.DB.prepare('SELECT at, title, body, link FROM notices WHERE user_id = ? ORDER BY at DESC LIMIT 30').bind(user.id).all();
  const chat = await env.DB.prepare(
    `SELECT COUNT(*) AS n FROM messages m LEFT JOIN chat_seen s ON s.room = m.room AND s.user_id = ?1
      WHERE (m.room LIKE 'dm:' || ?1 || ':%' OR m.room LIKE 'dm:%:' || ?1) AND m.user_id != ?1 AND m.at > COALESCE(s.at, 0)`,
  )
    .bind(user.id)
    .first();
  return { announcements, notices: notices.results, unreadChat: chat.n };
}

/** Upcoming and recent live classes, join links only for the people they are for. */
export async function schedule(app, { studentId } = {}) {
  const uid = await subjectOf(app, studentId);
  const { env, user } = app;
  const mine = isTeacher(user) && !studentId ? null : audiences(await membership(env, uid));
  const rows = await queryDocs(env, 'liveClasses', { where: [['startsAt', '>', Date.now() - 14 * DAY]], orderBy: [['startsAt', 'asc']], limit: 80 });
  return {
    classes: rows
      .filter((r) => !mine || mine.has(r.data.audience || 'all'))
      .map((r) => ({ ...r.data, id: r.id, joinUrl: user.role === 'parent' ? null : r.data.joinUrl })),
  };
}

function streakOf(days) {
  let at = Date.now();
  if (!days.has(dayOf(at))) at -= DAY; // today still counts as unbroken
  let n = 0;
  for (; days.has(dayOf(at)); at -= DAY) n += 1;
  return n;
}

/** One student's progress: tests, practice, weak chapters, attendance, fees, streak, badges. */
export async function overview(app, { studentId } = {}) {
  const uid = await subjectOf(app, studentId);
  const { env } = app;
  const student = await env.DB.prepare('SELECT id, name, email FROM users WHERE id = ?').bind(uid).first();
  if (!student) throw new HttpError(404, 'Student not found.');

  const { results: tests } = await env.DB.prepare(
    `SELECT id, json_extract(data, '$.testTitle') AS title, json_extract(data, '$.score') AS score, json_extract(data, '$.maxScore') AS maxScore,
            json_extract(data, '$.correct') AS correct, json_extract(data, '$.wrong') AS wrong, json_extract(data, '$.submittedAt') AS at
       FROM docs WHERE collection = 'testAttempts' AND json_extract(data, '$.userId') = ? AND json_extract(data, '$.status') != 'in_progress'
      ORDER BY at DESC LIMIT 60`,
  )
    .bind(uid)
    .all();

  // Answers by chapter, from tests and from chapter practice, counted inside the database
  const { results: byChapter } = await env.DB.prepare(
    `SELECT chapter, SUM(ok) AS correct, COUNT(*) AS total FROM (
       SELECT json_extract(j.value, '$.chapter') AS chapter, CASE WHEN json_extract(j.value, '$.isCorrect') = 1 THEN 1 ELSE 0 END AS ok
         FROM docs d, json_each(d.data, '$.results') j
        WHERE d.collection = 'testAttempts' AND json_extract(d.data, '$.userId') = ?1 AND json_extract(j.value, '$.isCorrect') IS NOT NULL
       UNION ALL
       SELECT json_extract(d.data, '$.chapter'), CASE WHEN json_extract(j.value, '$.isCorrect') = 1 THEN 1 ELSE 0 END
         FROM docs d, json_each(d.data, '$.result') j
        WHERE d.collection = 'results' AND json_extract(d.data, '$.userId') = ?1
     ) WHERE chapter IS NOT NULL AND chapter != '' GROUP BY chapter LIMIT 80`,
  )
    .bind(uid)
    .all();

  const { results: activity } = await env.DB.prepare(
    `SELECT json_extract(data, '$.createdAt') AS created, json_extract(data, '$.submittedAt') AS submitted, json_extract(data, '$.updatedAt') AS updated
       FROM docs WHERE collection IN ('results', 'testAttempts', 'progress', 'submissions') AND json_extract(data, '$.userId') = ? LIMIT 500`,
  )
    .bind(uid)
    .all();
  const days = new Set();
  activity.forEach((a) => {
    const t = new Date(a.submitted || a.updated || a.created || 0).getTime();
    if (t > 0) days.add(dayOf(t));
  });

  const m = await membership(env, uid);
  const courseIds = m.courses.map((c) => c.courseId).slice(0, 30);
  const [courseDocs, progress] = await Promise.all([
    getMany(env, 'courses', courseIds),
    getMany(env, 'progress', courseIds.map((c) => `${uid}_${c}`)),
  ]);
  const courses = courseIds.map((id) => {
    const done = Object.values(progress.get(`${uid}_${id}`)?.completed || {}).filter(Boolean).length;
    const total = courseDocs.get(id)?.lessonCount || 0;
    return { courseId: id, title: courseDocs.get(id)?.title || 'Course', done: Math.min(done, total), total };
  });

  const attendance = [];
  for (const b of m.batches.slice(0, 5)) {
    const rows = await queryDocs(env, 'attendance', { where: [['batchId', '==', b.batchId]], orderBy: [['date', 'desc']], limit: 90 });
    const marks = rows.map((r) => ({ date: r.data.date, mark: r.data.marks?.[uid] })).filter((r) => r.mark);
    attendance.push({ batchId: b.batchId, name: b.batchName, present: marks.filter((r) => r.mark !== 'A').length, total: marks.length, recent: marks.slice(0, 15) });
  }

  const [fees, certificates, practice] = await Promise.all([
    queryDocs(env, 'fees', { where: [['userId', '==', uid]], orderBy: [['dueDate', 'asc']], limit: 60 }),
    queryDocs(env, 'certificates', { where: [['userId', '==', uid]], limit: 40 }),
    env.DB.prepare("SELECT COUNT(*) AS n FROM docs WHERE collection = 'results' AND json_extract(data, '$.userId') = ?").bind(uid).first(),
  ]);

  const names = await getMany(env, 'chapters', byChapter.map((c) => c.chapter));
  const chapters = byChapter
    .map((c) => ({ chapter: c.chapter, name: names.get(c.chapter)?.name || 'Other', correct: c.correct, total: c.total, accuracy: Math.round((c.correct / c.total) * 100) }))
    .sort((a, b) => a.accuracy - b.accuracy);

  const streak = streakOf(days);
  const badges = [
    tests.length >= 1 && 'First test',
    tests.length >= 10 && '10 tests',
    practice.n >= 25 && '25 practice rounds',
    streak >= 7 && '7-day streak',
    streak >= 30 && '30-day streak',
    tests.some((a) => a.maxScore && a.score / a.maxScore >= 0.9) && '90% scorer',
    courses.some((c) => c.total && c.done >= c.total) && 'Course finished',
  ].filter(Boolean);

  return {
    student,
    tests,
    practiceRounds: practice.n,
    chapters,
    weak: chapters.filter((c) => c.total >= 3 && c.accuracy < 60).slice(0, 6),
    streak,
    activeDays: [...days].sort().slice(-60),
    badges,
    courses,
    attendance,
    fees: fees.map((f) => ({ ...f.data, id: f.id })),
    certificates: certificates.map((c) => ({ ...c.data, id: c.id })),
  };
}

/** Top students of the last 30 days, by the sum of their best score in each test. */
export async function leaderboard(app) {
  need(app);
  const { results } = await app.env.DB.prepare(
    `SELECT userId, MAX(name) AS name, SUM(best) AS points, COUNT(*) AS tests FROM (
       SELECT json_extract(data, '$.userId') AS userId, json_extract(data, '$.userName') AS name,
              json_extract(data, '$.testId') AS testId, MAX(json_extract(data, '$.score')) AS best
         FROM docs WHERE collection = 'testAttempts' AND json_extract(data, '$.status') != 'in_progress' AND json_extract(data, '$.submittedAt') > ?
        GROUP BY userId, testId
     ) GROUP BY userId ORDER BY points DESC LIMIT 20`,
  )
    .bind(Date.now() - 30 * DAY)
    .all();
  // First name and initial only
  const short = (n) => {
    const [first, ...rest] = String(n || 'Student').trim().split(/\s+/);
    return rest.length ? `${first} ${rest.at(-1)[0]}.` : first;
  };
  return { rows: results.map((r) => ({ name: short(r.name), points: r.points, tests: r.tests, me: r.userId === app.user.id })) };
}

// ------------------------------------------------------------ certificates
//
// A course gives a certificate for each of its modules and one for the whole course. The course says
// who issues them: "auto" (the moment the work is done) or "manual" (the institute presses the button).
// Work is done when every lesson is marked complete and every assignment has been checked.

async function makeCertificate(app, { userId, userName, course, courseId, section }) {
  const { env } = app;
  const sectionId = section?.id || null;
  const mine = await queryDocs(env, 'certificates', { where: [['userId', '==', userId], ['courseId', '==', courseId]], limit: 40 });
  const existing = mine.find((c) => (c.data.sectionId || null) === sectionId);
  if (existing) return { code: existing.id };
  const code = `CIM-${randomHex(5).toUpperCase()}`;
  const courseTitle = section ? `${course.title}: ${section.title}` : course.title;
  await env.DB.batch([
    putStatement(env, `certificates/${code}`, { userId, userName, courseId, courseTitle, sectionId, issuedAt: Date.now() }),
    env.DB.prepare("DELETE FROM docs WHERE collection = 'certificateDue' AND id = ?").bind(`${userId}_${courseId}_${sectionId || 'course'}`),
    noticeStatement(env, userId, 'Certificate ready', courseTitle, `/verify/${code}`),
  ]);
  return { code };
}

/** Where one student stands in every module of a course, and in the course as a whole. */
async function standing(env, userId, courseId) {
  const course = await getDoc(env, `courses/${courseId}`);
  if (!course) throw new HttpError(404, 'Course not found.');
  const [grant, progress, sections, lessons, checked, issued] = await Promise.all([
    getDoc(env, `enrollments/${userId}_${courseId}`),
    getDoc(env, `progress/${userId}_${courseId}`),
    queryDocs(env, `courses/${courseId}/sections`, { limit: 100 }),
    queryDocs(env, `courses/${courseId}/lessons`, { limit: 500 }),
    queryDocs(env, 'submissions', { where: [['userId', '==', userId], ['courseId', '==', courseId], ['status', '==', 'graded']], limit: 200 }),
    queryDocs(env, 'certificates', { where: [['userId', '==', userId], ['courseId', '==', courseId]], limit: 40 }),
  ]);
  const graded = new Set(checked.map((c) => c.data.lessonId));
  const codeOf = (sectionId) => issued.find((c) => (c.data.sectionId || null) === sectionId)?.id || null;
  const modules = sections
    .sort((a, b) => (a.data.order || 0) - (b.data.order || 0))
    .map((s) => {
      const own = lessons.filter((l) => l.data.sectionId === s.id);
      const done = own.filter((l) => progress?.completed?.[l.id]).length;
      const unchecked = own.filter((l) => l.data.type === 'assignment' && !graded.has(l.id)).length;
      return {
        sectionId: s.id,
        title: s.data.title,
        total: own.length,
        done,
        unchecked,
        ready: own.length > 0 && opens(grant, s.id) && done === own.length && unchecked === 0,
        code: codeOf(s.id),
      };
    });
  // Counted lesson by lesson, so one that sits outside every module still counts
  const everything = lessons.every((l) => opens(grant, l.data.sectionId) && progress?.completed?.[l.id] && (l.data.type !== 'assignment' || graded.has(l.id)));
  return {
    course,
    mode: course.certificateMode === 'manual' ? 'manual' : 'auto',
    modules,
    whole: { ready: Boolean(grant) && lessons.length > 0 && everything, code: codeOf(null) },
  };
}

/** Called when a student's work changes: issues what is earned, or tells the institute it is waiting. */
export async function settleCertificates(app, userId, courseId) {
  const { env } = app;
  const at = await standing(env, userId, courseId);
  const earned = [
    ...at.modules.filter((m) => m.ready && !m.code).map((m) => ({ id: m.sectionId, title: m.title })),
    ...(at.whole.ready && !at.whole.code ? [null] : []),
  ];
  if (!earned.length) return;
  const student = await env.DB.prepare('SELECT name, email FROM users WHERE id = ?').bind(userId).first();
  if (!student) return;
  const userName = student.name || student.email;
  for (const section of earned) {
    if (at.mode === 'auto') {
      await makeCertificate(app, { userId, userName, course: at.course, courseId, section });
      continue;
    }
    const title = section ? `${at.course.title}: ${section.title}` : at.course.title;
    const added = await env.DB.prepare("INSERT OR IGNORE INTO docs (collection, id, data, updated_at) VALUES ('certificateDue', ?, ?, ?)")
      .bind(`${userId}_${courseId}_${section?.id || 'course'}`, JSON.stringify({ userId, userName, courseId, sectionId: section?.id || null, title, at: Date.now() }), Date.now())
      .run();
    if (!added.meta.changes) continue;
    const { results: admins } = await env.DB.prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 10").all();
    if (admins.length) await env.DB.batch(admins.map((a) => noticeStatement(env, a.id, 'Certificate waiting for you', `${userName}: ${title}`, `/admin/students/${userId}`)));
  }
}

/** A student asks about their own certificates; staff may ask about anyone. */
export async function certificateStatus(app, { courseId, userId }) {
  const user = need(app);
  const who = userId && userId !== user.id ? (await needOwnCourse(app, courseId), userId) : user.id;
  const { course, ...at } = await standing(app.env, who, String(courseId || '-'));
  return { ...at, courseTitle: course.title };
}

/** For a course that issues by itself: the student asks for one that is earned but not yet there. */
export async function claimCertificate(app, { courseId, sectionId }) {
  const user = need(app);
  const at = await standing(app.env, user.id, String(courseId || '-'));
  const section = sectionId ? at.modules.find((m) => m.sectionId === sectionId) : null;
  const part = sectionId ? section : at.whole;
  if (!part) throw new HttpError(404, 'Module not found.');
  if (part.code) return { code: part.code };
  if (at.mode === 'manual') throw new HttpError(400, 'The institute issues certificates for this course. Yours will appear here once it is issued.', 'failed-precondition');
  if (!part.ready) throw new HttpError(400, 'Finish every lesson, and have your assignments checked, first.', 'failed-precondition');
  return makeCertificate(app, {
    userId: user.id, userName: user.name || user.email, course: at.course, courseId, section: section && { id: section.sectionId, title: section.title },
  });
}

/** The institute issues one itself: a module's, or without sectionId the whole course's. */
export async function issueCertificate(app, { userId, courseId, sectionId }) {
  const staff = await needOwnCourse(app, courseId);
  const [course, student, section] = await Promise.all([
    getDoc(app.env, `courses/${courseId}`),
    app.env.DB.prepare('SELECT id, name, email FROM users WHERE id = ?').bind(userId).first(),
    sectionId ? getDoc(app.env, `courses/${courseId}/sections/${sectionId}`) : null,
  ]);
  if (!course || !student || (sectionId && !section)) throw new HttpError(404, 'Student, course or module not found.');
  const out = await makeCertificate(app, {
    userId, userName: student.name || student.email, course, courseId, section: section && { ...section, id: sectionId },
  });
  await auditStatement(app.env, staff, 'certificate issued', out.code).run();
  return out;
}

/** Students of a course who have finished something and are waiting for the institute. */
export async function certificatesDue(app, { courseId }) {
  await needOwnCourse(app, courseId);
  const waiting = await queryDocs(app.env, 'certificateDue', { where: [['courseId', '==', String(courseId || '-')]], limit: 200 });
  return { waiting: waiting.map((w) => w.data).sort((a, b) => a.at - b.at) };
}

/** Public: is this certificate real? */
export async function verifyCertificate(app, { code }) {
  const found = /^CIM-[0-9A-F]{10}$/.test(String(code)) ? await getDoc(app.env, `certificates/${code}`) : null;
  if (!found) return { valid: false };
  return { valid: true, code, userName: found.userName, courseTitle: found.courseTitle, issuedAt: found.issuedAt };
}

// ------------------------------------------------------------ parents

export async function parentCode(app, { renew } = {}) {
  const user = need(app);
  if (user.role !== 'student') throw new HttpError(403, 'Only a student account has a parent code.');
  const row = await app.env.DB.prepare('SELECT parent_code FROM users WHERE id = ?').bind(user.id).first();
  if (row.parent_code && !renew) return { code: row.parent_code };
  const code = randomHex(4).toUpperCase();
  await app.env.DB.prepare('UPDATE users SET parent_code = ? WHERE id = ?').bind(code, user.id).run();
  return { code };
}

export async function linkChild(app, { code }) {
  const user = need(app);
  if (user.role !== 'parent') throw new HttpError(403, 'Log in with a parent account.');
  await rateLimit(app.env, `link:${user.id}`, 10, 60 * 60 * 1000);
  const child = await app.env.DB.prepare("SELECT id, name FROM users WHERE parent_code = ? AND role = 'student'")
    .bind(String(code || '').trim().toUpperCase())
    .first();
  if (!child) throw new HttpError(404, 'No student has this code. Ask your child to check it on their Account page.');
  await app.env.DB.batch([
    app.env.DB.prepare('INSERT OR IGNORE INTO parent_links (parent_id, student_id) VALUES (?, ?)').bind(user.id, child.id),
    noticeStatement(app.env, child.id, 'A parent account was linked', user.name || user.email, '/student/account'),
  ]);
  return { name: child.name };
}

export async function children(app) {
  const user = need(app);
  return { children: await myChildren(app.env, user.id) };
}

/** A student sees who is linked to them and can remove them. */
export async function myParents(app, { remove } = {}) {
  const user = need(app);
  if (remove) await app.env.DB.prepare('DELETE FROM parent_links WHERE student_id = ? AND parent_id = ?').bind(user.id, remove).run();
  const { results } = await app.env.DB.prepare(
    'SELECT u.id, u.name, u.email FROM parent_links l JOIN users u ON u.id = l.parent_id WHERE l.student_id = ?',
  )
    .bind(user.id)
    .all();
  return { parents: results };
}

// ------------------------------------------------------------ batches

/** Adds students to a batch and gives them the batch's courses and test series (no bill). */
export async function addToBatch(app, { batchId, userIds }) {
  const staff = needArea(app, 'batches');
  const { env } = app;
  const batch = await getDoc(env, `batches/${batchId}`);
  if (!batch) throw new HttpError(404, 'Batch not found.');
  // Few at a time, to stay inside the free plan's query allowance
  const ids = (userIds || []).slice(0, 3);
  if (!ids.length) throw new HttpError(400, 'Pick at least one student.');
  const { results: people } = await env.DB.prepare(`SELECT id, name, email FROM users WHERE id IN (${ids.map(() => '?').join(',')})`)
    .bind(...ids)
    .all();
  const products = [];
  for (const id of (batch.courseIds || []).slice(0, 5)) products.push(['enrollments', 'courseId', 'courseTitle', id, await getDoc(env, `courses/${id}`)]);
  for (const id of (batch.seriesIds || []).slice(0, 5)) products.push(['seriesAccess', 'seriesId', 'seriesTitle', id, await getDoc(env, `testSeries/${id}`)]);

  const now = Date.now();
  const statements = [];
  for (const p of people) {
    const who = { userId: p.id, userName: p.name, userEmail: p.email };
    statements.push(putStatement(env, `batchMembers/${batchId}_${p.id}`, { ...who, batchId, batchName: batch.name, createdAt: now }));
    for (const [collection, field, titleField, refId, product] of products) {
      if (!product) continue;
      // A batch gives the whole course, also to someone who had bought only some modules
      if (collection === 'enrollments') statements.push(env.DB.prepare("UPDATE docs SET data = json_remove(data, '$.modules') WHERE collection = 'enrollments' AND id = ?").bind(`${p.id}_${refId}`));
      // Keeps an existing grant (for example one that was paid for) as it is
      statements.push(
        env.DB.prepare('INSERT OR IGNORE INTO docs (collection, id, data, updated_at) VALUES (?, ?, ?, ?)').bind(
          collection,
          `${p.id}_${refId}`,
          JSON.stringify({ ...who, [field]: refId, [titleField]: product.title, source: 'batch', batchId, createdAt: now }),
          now,
        ),
      );
    }
    statements.push(noticeStatement(env, p.id, 'Added to a batch', batch.name, '/student/library'));
  }
  statements.push(auditStatement(env, staff, 'added to batch', `${batch.name}: ${people.map((p) => p.email).join(', ')}`));
  await env.DB.batch(statements);
  people.forEach((p) =>
    sendMail(app, { to: p.email, name: p.name, subject: `You are in ${batch.name}`, message: 'Your batch courses and tests are in your library.', link: siteLink(env, app.request, '/student/library') }),
  );
  return { added: people.length };
}
