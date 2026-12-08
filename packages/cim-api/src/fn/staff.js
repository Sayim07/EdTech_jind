// Staff accounts made by an admin: teachers (each with the areas they may work in), admins and
// developers. The new person chooses their own password from a link.
import { HttpError, randomHex } from '../http.js';
import { getDoc, putStatement } from '../store.js';
import { AREAS, isAdmin } from '../roles.js';
import { auditStatement, noticeStatement } from '../access.js';
import { setRole } from '../auth.js';
import { sendMail, siteLink } from '../mail.js';
import { invite } from './office.js';

const STAFF_ROLES = ['faculty', 'admin', 'developer'];

const needAdmin = (app) => {
  if (!app.user) throw new HttpError(401, 'Please log in.');
  if (!isAdmin(app.user)) throw new HttpError(403, 'Only an admin can manage staff.');
  return app.user;
};

function cleanAreas(areas) {
  const list = AREAS.filter((a) => Array.isArray(areas) && areas.includes(a));
  if (!list.length) throw new HttpError(400, 'Switch on at least one area for this teacher.');
  return list;
}

const areaStatement = (env, userId, areas) =>
  env.DB.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value').bind(`areas:${userId}`, JSON.stringify(areas));

export async function staffList(app) {
  needAdmin(app);
  const { results } = await app.env.DB.prepare(
    "SELECT u.id, u.name, u.email, u.role, u.password_hash IS NOT NULL AS joined, p.value AS areas FROM users u LEFT JOIN settings p ON p.key = 'areas:' || u.id WHERE u.role IN ('faculty', 'admin', 'developer') ORDER BY u.role, u.name LIMIT 200",
  ).all();
  return {
    areas: AREAS,
    staff: results.map((u) => ({ ...u, joined: Boolean(u.joined), areas: u.role === 'faculty' && u.areas ? JSON.parse(u.areas) : null })),
  };
}

/** Makes a staff account, or turns an existing account into one. */
export async function addStaff(app, data) {
  const admin = needAdmin(app);
  const { env } = app;
  const email = String(data.email || '').trim().toLowerCase();
  const name = String(data.name || '').trim().slice(0, 80);
  const phone = String(data.phone || '').trim().slice(0, 20) || null;
  const role = STAFF_ROLES.includes(data.role) ? data.role : null;
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new HttpError(400, 'Enter their email address.');
  if (!role) throw new HttpError(400, 'Choose a role.');
  const areas = role === 'faculty' ? cleanAreas(data.areas) : null;

  let person = await env.DB.prepare('SELECT id, name, email, role FROM users WHERE email = ?').bind(email).first();
  const created = !person;
  let link = null;
  if (person) {
    if (person.id === admin.id) throw new HttpError(400, 'You cannot change your own role.');
    await setRole(env, person.id, role);
  } else {
    if (!name) throw new HttpError(400, 'Enter their name.');
    person = { id: randomHex(14), email, name, role };
    await env.DB.batch([
      env.DB.prepare('INSERT INTO users (id, email, name, phone, role, ref_code, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(person.id, email, name, phone, role, `REF${randomHex(3).toUpperCase()}`, Date.now()),
      putStatement(env, `users/${person.id}`, { name, email, phone, role, targetExams: [], createdAt: Date.now() }),
    ]);
    link = await invite(app, person.id, email);
  }

  const statements = areas ? [areaStatement(env, person.id, areas)] : [];
  // Put the teacher on the chosen courses and test series
  const wanted = [...(data.courseIds || []).map((id) => ['courses', id]), ...(data.seriesIds || []).map((id) => ['testSeries', id])];
  if (role === 'faculty') {
    for (const [collection, id] of wanted.slice(0, 12)) {
      const path = `${collection}/${String(id).replace(/\//g, '')}`;
      const product = await getDoc(env, path);
      if (!product) continue;
      statements.push(putStatement(env, path, { ...product, facultyIds: [...new Set([...(product.facultyIds || []), person.id])] }));
    }
  }
  statements.push(noticeStatement(env, person.id, 'You are on the CIM India team', role, `/${role}`));
  statements.push(auditStatement(env, admin, `${role} ${created ? 'account made' : 'role given'}`, email));
  await env.DB.batch(statements);

  const login = siteLink(env, app.request, `/${role}/login`);
  sendMail(app, {
    to: email,
    name: person.name,
    subject: created ? 'Your CIM India staff account' : `You are now ${role} at CIM India`,
    message: created
      ? `An account has been made for you. Open this link within 7 days to choose your password, then sign in at ${login}`
      : 'Sign in with your usual password.',
    link: link || login,
  });
  return { userId: person.id, created, passwordLink: link, loginLink: login };
}

export async function setAreas(app, { userId, areas }) {
  const admin = needAdmin(app);
  const person = await app.env.DB.prepare("SELECT id, email FROM users WHERE id = ? AND role = 'faculty'").bind(userId || '').first();
  if (!person) throw new HttpError(404, 'Teacher not found.');
  const list = cleanAreas(areas);
  await app.env.DB.batch([areaStatement(app.env, person.id, list), auditStatement(app.env, admin, `areas set: ${list.join(' ')}`, person.email)]);
  return { areas: list };
}

/** A fresh "choose your password" link for a colleague. */
export async function staffLink(app, { userId }) {
  const admin = needAdmin(app);
  const person = await app.env.DB.prepare("SELECT id, email FROM users WHERE id = ? AND role IN ('faculty', 'admin', 'developer')").bind(userId || '').first();
  if (!person || person.id === admin.id) throw new HttpError(404, 'Staff member not found.');
  await auditStatement(app.env, admin, 'password link made', person.email).run();
  return { link: await invite(app, person.id, person.email) };
}
