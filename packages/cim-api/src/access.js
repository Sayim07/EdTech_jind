// Small checks and helpers shared by several features.
import { getDoc } from './store.js';
import { isAdmin, isTeacher } from './roles.js';

/** A grant (enrollment or series access) counts until its expiry date, if it has one. */
export const active = (grant) => Boolean(grant) && (!grant.expiresAt || grant.expiresAt > Date.now());

export const hasCourse = async (env, uid, courseId) => active(await getDoc(env, `enrollments/${uid}_${courseId}`));
// A course can be bought whole or module by module (a module is a section of the course). An enrollment
// with a `modules` list opens only those; without one it opens everything.
export const opens = (grant, sectionId) => active(grant) && (!grant.modules || grant.modules.includes(sectionId));

export async function hasLesson(env, uid, courseId, lessonId) {
  const grant = await getDoc(env, `enrollments/${uid}_${courseId}`);
  if (!active(grant)) return false;
  if (!grant.modules) return true;
  const lesson = await getDoc(env, `courses/${courseId}/lessons/${lessonId}`);
  return Boolean(lesson) && grant.modules.includes(lesson.sectionId);
}

export const hasSeriesGrant = async (env, uid, seriesId) => active(await getDoc(env, `seriesAccess/${uid}_${seriesId}`));

/** Faculty manage only courses and test series they own or were added to. Admins manage all. */
export function manages(user, product) {
  if (isAdmin(user)) return true;
  if (!isTeacher(user) || !product) return false;
  return product.ownerId === user.id || (product.facultyIds || []).includes(user.id);
}

/** Settings the admin edits on the Settings page. */
export async function siteSettings(env) {
  const saved = (await getDoc(env, 'settings/site')) || {};
  return { legalName: 'Central Institute of Management', address: '', gstin: '', gstRate: 0, referralPercent: 0, maxDevices: 2, ...saved };
}

export const auditStatement = (env, user, action, target) =>
  env.DB.prepare('INSERT INTO audit (at, user_id, name, action, target) VALUES (?, ?, ?, ?, ?)').bind(
    Date.now(),
    user.id,
    user.name || user.email,
    action,
    target || null,
  );

export const noticeStatement = (env, userId, title, text, link) =>
  env.DB.prepare('INSERT INTO notices (user_id, at, title, body, link) VALUES (?, ?, ?, ?, ?)').bind(userId, Date.now(), title, text || null, link || null);

/** Invoice numbers count up by one and are never reused. */
export async function nextInvoiceNo(env) {
  const row = await env.DB.prepare(
    "INSERT INTO settings (key, value) VALUES ('invoice-no', '1') ON CONFLICT (key) DO UPDATE SET value = CAST(value AS INTEGER) + 1 RETURNING value",
  ).first();
  return `DS-${new Date().getFullYear()}-${String(Math.trunc(Number(row.value))).padStart(5, '0')}`;
}
