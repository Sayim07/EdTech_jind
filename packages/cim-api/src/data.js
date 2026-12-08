// The /api/db endpoints the websites use to read and write records.
import { HttpError, body, rateLimit } from './http.js';
import { applyUpdate, deepMerge, deleteStatement, getDoc, getMany, putStatement, queryRows, segmentsOf, splitDoc } from './store.js';
import { CATALOGUE, canRead, canWrite, context, readsAll, requiredFilter } from './rules.js';
import { auditStatement, noticeStatement } from './access.js';
import { isAdmin, isTeacher } from './roles.js';
import { pingDevices } from './push.js';
import { afterQuestionWrites } from './questions.js';
import { sendMail, siteLink } from './mail.js';
import { settleCertificates } from './fn/school.js';

const PAGE = 500;
export const MAX_OPS = 20; // keeps one request inside the free plan's query allowance

const denied = (user) => new HttpError(user ? 403 : 401, user ? 'You do not have permission to do this.' : 'Please log in.');

// The session secret of a running test never leaves the server
function clean(collection, data) {
  if (collection === 'testAttempts' && data) delete data.sessionHash;
  return data;
}

export async function dbGet(app, request) {
  const { path } = await body(request);
  const parts = segmentsOf(path, 'doc');
  const data = await getDoc(app.env, path);
  if (!(await canRead(context(app.env, app.user), parts, data))) throw denied(app.user);
  return { data: clean(parts.slice(0, -1).join('/'), data) };
}

export async function dbQuery(app, request) {
  const { env, user } = app;
  const input = await body(request);
  const { path } = input;
  const parts = segmentsOf(path, 'collection');
  const where = Array.isArray(input.where) ? input.where : [];
  const options = { where, orderBy: input.orderBy || [], startAfter: input.startAfter };
  const offset = Math.max(0, Number(input.offset) || 0);
  const wanted = Number.isInteger(input.limit) ? input.limit : Infinity;
  const take = Math.max(0, Math.min(PAGE, wanted - offset));

  if (readsAll(user, path)) {
    const rows = await queryRows(env, path, { ...options, limit: take, offset });
    const more = rows.length === take && take === PAGE && offset + take < wanted;
    // Passed through as text: parsing thousands of questions would exceed the time allowed
    if (path !== 'testAttempts') {
      const docs = rows.map((r) => `{"id":${JSON.stringify(r.id)},"data":${r.data}}`).join(',');
      return new Response(`{"docs":[${docs}],"next":${more ? offset + take : null}}`, { headers: { 'Content-Type': 'application/json' } });
    }
    return { docs: rows.map((r) => ({ id: r.id, data: clean(path, JSON.parse(r.data)) })), next: more ? offset + take : null };
  }

  const need = requiredFilter(user, path);
  const listable = need || CATALOGUE.includes(path) || (['courses', 'testSeries'].includes(parts[0]) && parts.length > 1);
  if (!listable) throw denied(user);
  if (need) {
    const ok = where.some(([f, op, v]) => f === need.field && (need.value === undefined ? op === 'in' || op === '==' : op === '==' && v === need.value));
    if (!user || !ok) throw denied(user);
  }
  // Public listings only ever contain published items
  if (CATALOGUE.includes(path)) options.where = [...where, ['status', '==', 'published']];

  const rows = await queryRows(env, path, { ...options, limit: take, offset });
  const ctx = context(env, user);
  const docs = [];
  for (const row of rows) {
    const data = JSON.parse(row.data);
    if (await canRead(ctx, [...parts, row.id], data)) docs.push({ id: row.id, data: clean(path, data) });
  }
  if (parts.length > 1 && rows.length && !docs.length) throw denied(user);
  return { docs, next: rows.length === take && take === PAGE && offset + take < wanted ? offset + take : null };
}

/** ops: [{ type: "set" | "update" | "delete", path, data, merge }] */
export async function dbWrite(app, request) {
  const { env, user } = app;
  const { ops } = await body(request);
  if (!Array.isArray(ops) || !ops.length || ops.length > MAX_OPS) throw new HttpError(400, `Send 1 to ${MAX_OPS} changes at a time.`);

  // Current versions, one query per collection
  const targets = ops.map((op) => ({ op, ...splitDoc(op.path), parts: segmentsOf(op.path, 'doc') }));
  const existing = new Map();
  for (const collection of new Set(targets.map((t) => t.collection))) {
    const found = await getMany(env, collection, targets.filter((t) => t.collection === collection).map((t) => t.id));
    found.forEach((data, id) => existing.set(`${collection}/${id}`, data));
  }

  const ctx = context(env, user);
  const statements = [];
  const changes = [];
  for (const { op, collection, id, parts } of targets) {
    const before = existing.get(op.path) ?? null;
    let after = null;
    let kind = 'delete';

    if (op.type !== 'delete') {
      if (!op.data || typeof op.data !== 'object' || Array.isArray(op.data)) throw new HttpError(400, 'Nothing to save.');
      if (op.type === 'update') {
        if (!before) throw new HttpError(404, 'That record no longer exists.');
        after = applyUpdate(before, op.data);
      } else after = op.merge ? deepMerge(before, op.data) : { ...op.data };
      kind = before ? 'update' : 'create';
      // Roles change only through the staff page
      if (collection === 'users') after.role = before?.role ?? (after.role === 'user' || !after.role ? 'student' : after.role);
      // A teacher owns what they create, and cannot reassign it
      // The server decides when an application arrived and that nobody has looked at it yet
      if (collection === 'applications' && !before) Object.assign(after, { status: 'new', createdAt: Date.now() });
      if ((collection === 'courses' || collection === 'testSeries') && isTeacher(user) && !isAdmin(user)) {
        if (before) Object.assign(after, { ownerId: before.ownerId ?? null, facultyIds: before.facultyIds ?? [] });
        else Object.assign(after, { ownerId: user.id, facultyIds: [] });
      }
      if (collection === 'announcements' && user) {
        Object.assign(after, { createdBy: before?.createdBy ?? user.id, byName: before?.byName ?? (user.name || 'CIM India'), createdAt: before?.createdAt ?? Date.now() });
      }
    }

    if (!(await canWrite(ctx, kind, parts, before, after))) throw denied(user);
    if (collection === 'contacts' && kind === 'create') {
      await rateLimit(env, `contact:${request.headers.get('CF-Connecting-IP') || 'local'}`, 5, 60 * 60 * 1000);
      // Stamped after the check, so a visitor cannot choose them
      Object.assign(after, { status: 'new', createdAt: Date.now() });
    }

    if (collection === 'applications' && kind === 'create') await rateLimit(env, `apply:${request.headers.get('CF-Connecting-IP') || 'local'}`, 5, 60 * 60 * 1000);

    statements.push(after ? putStatement(env, op.path, after) : deleteStatement(env, op.path));
    existing.set(op.path, after);
    changes.push({ collection, id, parts, before, after, kind });
  }

  // What staff change is recorded
  if (isTeacher(user)) {
    const first = changes[0];
    statements.push(auditStatement(env, user, `${first.kind}${changes.length > 1 ? ` (${changes.length} records)` : ''}`, `${first.collection}/${first.id}`));
  }
  changes.forEach((c) => {
    if (c.collection === 'submissions' && c.after?.status === 'graded' && c.before?.status !== 'graded') {
      statements.push(noticeStatement(env, c.after.userId, 'Assignment checked', c.after.lessonTitle, `/student/learn/${c.after.courseId}/${c.after.lessonId}`));
    }
    if (c.collection === 'fees' && c.kind === 'create') {
      statements.push(noticeStatement(env, c.after.userId, 'New fee', `${c.after.title}: Rs ${c.after.amount}`, '/student/progress'));
    }
  });

  await env.DB.batch(statements);
  if (changes.some((c) => c.kind === 'create' && ['announcements', 'liveClasses'].includes(c.collection))) pingDevices(app);

  const questions = changes.filter((c) => c.collection === 'questions');
  if (questions.length) await afterQuestionWrites(env, questions);
  changes.forEach((c) => notify(app, request, c));
  // A finished lesson or a checked assignment may have earned a certificate
  const earned = new Map();
  for (const { collection, before, after } of changes) {
    const finished = collection === 'progress' && after && JSON.stringify(after.completed || {}) !== JSON.stringify(before?.completed || {});
    const checked = collection === 'submissions' && after?.status === 'graded' && before?.status !== 'graded';
    if (finished || checked) earned.set(`${after.userId}_${after.courseId}`, after);
  }
  // The work is already saved, so a problem here must not turn it into an error
  for (const work of [...earned.values()].slice(0, 3)) await settleCertificates(app, work.userId, work.courseId).catch((e) => console.error('certificate', e));
  return { ok: true };
}

function notify(app, request, { collection, before, after, kind }) {
  const { env } = app;
  if (collection === 'contacts' && kind === 'create') {
    sendMail(app, {
      to: env.ADMIN_EMAIL,
      name: 'CIM India team',
      subject: `Website message from ${after.name || 'a visitor'}`,
      message: `${after.message}\n\nEmail: ${after.email || '-'}  Phone: ${after.contact || '-'}`,
      link: siteLink(env, request, '/admin/enquiries'),
    });
  }
  if (collection === 'applications' && kind === 'create') {
    sendMail(app, {
      to: env.ADMIN_EMAIL,
      name: 'CIM India admissions',
      subject: `Admission application: ${after.programme}`,
      message: `${after.name}
Email: ${after.email}  Phone: ${after.phone}
Programme: ${after.programme}
Qualification: ${after.qualification || '-'}  City: ${after.city || '-'}
${after.message || ''}`,
      link: siteLink(env, request, '/admin/applications'),
    });
  }
  if (collection === 'submissions' && after?.status === 'graded' && before?.status !== 'graded' && after.userEmail) {
    sendMail(app, {
      to: after.userEmail,
      name: after.userName,
      subject: 'Your assignment has been checked',
      message: `${after.lessonTitle || 'Your assignment'}: ${after.marks ?? '-'} marks.${after.feedback ? ` Feedback: ${after.feedback}` : ''}`,
      link: siteLink(env, request, `/student/learn/${after.courseId}/${after.lessonId}`),
    });
  }
  if (['enrollments', 'seriesAccess'].includes(collection) && kind === 'create' && after.source !== 'payment') {
    const title = after.courseTitle || after.seriesTitle;
    sendMail(app, {
      to: after.userEmail || (after.userId === app.user?.id ? app.user.email : null),
      name: after.userName || app.user?.name,
      subject: `You have joined ${title || 'a new item'}`,
      message: `${title || 'It'} is now in your library.`,
      link: siteLink(env, request, '/student/library'),
    });
  }
}
