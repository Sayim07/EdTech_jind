// Who may read and write what. Everything is refused unless a rule here allows it.
import { getDoc } from './store.js';
import { can, isAdmin, isTeacher } from './roles.js';
import { active, manages, opens } from './access.js';

export function context(env, user) {
  const cache = new Map();
  const memo = (key, load) => {
    if (!cache.has(key)) cache.set(key, load());
    return cache.get(key);
  };
  const doc = (path) => memo(path, () => getDoc(env, path));
  return {
    env,
    user,
    doc,
    enrolled: async (courseId) => Boolean(user) && active(await doc(`enrollments/${user.id}_${courseId}`)),
    owns: async (kind, refId) => Boolean(user) && active(await doc(`${kind === 'series' ? 'seriesAccess' : 'enrollments'}/${user.id}_${refId}`)),
    // Students see a question (with its answer) only after they have attempted it
    attempted: () =>
      memo('attempted', async () => {
        const { results } = await env.DB.prepare(
          `SELECT j.key AS id FROM docs d, json_each(d.data, '$.result') j
            WHERE d.collection = 'results' AND json_extract(d.data, '$.userId') = ?1
           UNION
           SELECT j.value AS id FROM docs d, json_each(d.data, '$.questionIds') j
            WHERE d.collection = 'testAttempts' AND json_extract(d.data, '$.userId') = ?1
              AND json_extract(d.data, '$.status') != 'in_progress'`,
        )
          .bind(user.id)
          .all();
        return new Set(results.map((r) => r.id));
      }),
  };
}

const OWNED = ['results', 'orders', 'seriesAccess', 'enrollments', 'progress', 'submissions', 'testAttempts', 'notes', 'fees', 'certificates', 'batchMembers'];
const TEACHER_SEES = ['enrollments', 'progress', 'submissions', 'testAttempts', 'batchMembers', 'certificates'];
const TEACHER_AREAS = ['questions', 'courses', 'testSeries', 'bundles', 'feedbacks', 'announcements', 'liveClasses', 'batches', 'attendance', 'papers', 'reviews'];
/** Listed publicly, but only once published */
export const CATALOGUE = ['courses', 'testSeries', 'bundles', 'papers'];

/** True when this person may read every document of the collection, so no per-document check is needed. */
export function readsAll(user, collection) {
  if (collection === 'chapters' || collection === 'topics' || collection === 'reviews') return true;
  if (isAdmin(user)) return true;
  if (!isTeacher(user)) return false;
  const root = collection.split('/')[0];
  if (!TEACHER_AREAS.includes(root) && !TEACHER_SEES.includes(root)) return false;
  return !NEEDS[root] || NEEDS[root].some((area) => can(user, area));
}

/** Records a teacher may only read with one of these areas switched on. */
const NEEDS = {
  questions: ['questions', 'courses'],
  submissions: ['assignments'],
  testAttempts: ['proctoring', 'courses'],
  batches: ['batches', 'announcements', 'live'],
  batchMembers: ['batches'],
  attendance: ['batches'],
};

/** The area a teacher needs in order to change each kind of record. */
const CHANGES = {
  questions: 'questions',
  chapters: 'questions',
  topics: 'questions',
  courses: 'courses',
  testSeries: 'courses',
  reviews: 'courses',
  liveClasses: 'live',
  attendance: 'batches',
  papers: 'papers',
  announcements: 'announcements',
  testAttempts: 'proctoring',
  submissions: 'assignments',
};

/** Extra filter a non-staff query must carry, so it cannot scan other people's records. */
export function requiredFilter(user, collection) {
  if (OWNED.includes(collection)) return { field: 'userId', value: user?.id };
  if (collection === 'questions') return { field: '__id__' };
  return null;
}

export async function canRead(ctx, parts, data) {
  const { user } = ctx;
  const [root, id, sub] = parts;
  const collection = parts.slice(0, -1).join('/');
  if (readsAll(user, collection)) return true;
  if (root === 'settings') return id === 'site' || id === 'home';
  // A document that does not exist holds nothing to protect
  if (data === null) return Boolean(user) || CATALOGUE.includes(root);

  if (parts.length === 2) {
    if (CATALOGUE.includes(root)) return data.status === 'published';
    if (root === 'users') return user?.id === id;
    if (root === 'questions') return Boolean(user) && (await ctx.attempted()).has(id);
    if (OWNED.includes(root)) return Boolean(user) && data.userId === user.id;
    return false;
  }

  if (root === 'courses' || root === 'testSeries') {
    const parent = await ctx.doc(`${root}/${id}`);
    if (sub === 'content') {
      const lesson = await ctx.doc(`courses/${id}/lessons/${parts[3]}`);
      if (user && opens(await ctx.doc(`enrollments/${user.id}_${id}`), lesson?.sectionId)) return true;
      return parent?.status === 'published' && lesson?.isFreePreview === true;
    }
    if (sub === 'paper') return false;
    return parent?.status === 'published';
  }
  return false;
}

const CONTACT_FIELDS = ['name', 'email', 'contact', 'message'];
const APPLICATION_FIELDS = ['name', 'email', 'phone', 'programme', 'programmeId', 'qualification', 'city', 'dob', 'message', 'status', 'createdAt'];

/** An admission application from the public website: known fields only, bounded, always starting as "new". */
export const validApplication = (a) =>
  Object.entries(a).every(([k, v]) => APPLICATION_FIELDS.includes(k) && (k === 'createdAt' || (typeof v === 'string' && v.length <= 1000))) &&
  ['name', 'email', 'phone', 'programme'].every((k) => typeof a[k] === 'string' && a[k].trim()) &&
  a.status === 'new';

const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** What a teacher who is not an admin may change. */
async function teacherMay(ctx, op, parts, before, after) {
  const { user } = ctx;
  const [root, id] = parts;
  if (CHANGES[root] && !can(user, CHANGES[root])) return false;
  if (['questions', 'chapters', 'topics', 'liveClasses', 'attendance', 'papers'].includes(root)) return true;
  if (root === 'courses' || root === 'testSeries') {
    if (parts.length > 2) return manages(user, await ctx.doc(`${root}/${id}`));
    if (op === 'create') return after.ownerId === user.id;
    // Only an admin hands a course to someone else
    return manages(user, before) && (op === 'delete' || (same(before.ownerId, after.ownerId) && same(before.facultyIds, after.facultyIds)));
  }
  if (root === 'announcements') return op === 'create' ? after.createdBy === user.id : before.createdBy === user.id;
  if (['testAttempts', 'submissions', 'feedbacks'].includes(root)) return op === 'update';
  if (root === 'reviews') return op === 'delete';
  return false;
}

/** op is "create", "update" or "delete"; `after` is the document as it would be saved. */
export async function canWrite(ctx, op, parts, before, after) {
  const { user } = ctx;
  const [root, id] = parts;

  if (isAdmin(user)) {
    // Money and exam records are written only by the server
    if (['orders', 'results', 'referrals'].includes(root)) return false;
    if (root === 'testAttempts') return op === 'update';
    if (root === 'certificates') return op === 'delete';
    return true;
  }

  if (root === 'contacts') {
    return (
      op === 'create' &&
      Object.keys(after).every((k) => CONTACT_FIELDS.includes(k) && typeof after[k] === 'string') &&
      typeof after.message === 'string' &&
      after.message.length < 2000
    );
  }
  if (root === 'applications') return op === 'create' && parts.length === 2 && validApplication(after);
  if (!user) return false;
  if (isTeacher(user) && (await teacherMay(ctx, op, parts, before, after))) return true;

  const mine = (field = 'userId') => after?.[field] === user.id;

  if (root === 'users') {
    return id === user.id && op !== 'delete' && (after.role === undefined || after.role === (before?.role ?? 'student'));
  }

  if (root === 'feedbacks') return op === 'create' || (op === 'update' && before.email === after.email && after.resolved === false);

  // Everything below is for students
  if (user.role !== 'student') return false;

  if (root === 'enrollments' || root === 'seriesAccess') {
    const [kind, field] = root === 'enrollments' ? ['courses', 'courseId'] : ['testSeries', 'seriesId'];
    if (op !== 'create' || !mine() || id !== `${user.id}_${after[field]}` || after.source !== 'free' || after.expiresAt) return false;
    const product = await ctx.doc(`${kind}/${after[field]}`);
    return product?.price === 0 && product.status === 'published' && !product.validityDays;
  }

  if (root === 'progress') {
    return op !== 'delete' && mine() && id === `${user.id}_${after.courseId}` && ctx.enrolled(after.courseId);
  }

  if (root === 'notes') {
    if (op === 'delete') return before.userId === user.id;
    return mine() && id === `${user.id}_${after.lessonId}` && String(after.text || '').length <= 5000;
  }

  if (root === 'reviews') {
    if (op === 'delete') return before.userId === user.id;
    const rating = after.rating;
    return (
      mine() &&
      id === `${after.refId}_${user.id}` &&
      ['course', 'series'].includes(after.kind) &&
      Number.isInteger(rating) &&
      rating >= 1 &&
      rating <= 5 &&
      String(after.text || '').length <= 500 &&
      ctx.owns(after.kind, after.refId)
    );
  }

  if (root === 'submissions') {
    const graded = ['marks', 'feedback', 'gradedAt'].some((k) => after?.[k] !== undefined && after[k] !== null && after[k] !== before?.[k]);
    if (op === 'delete' || !mine() || after.status !== 'submitted' || graded) return false;
    // A file may only be attached from the student's own folder
    if (after.filePath && !String(after.filePath).startsWith(`submissions/${user.id}/`)) return false;
    if (op === 'update') return before.userId === user.id && before.status === 'submitted';
    return id === `${user.id}_${after.lessonId}` && ctx.enrolled(after.courseId);
  }

  return false;
}
