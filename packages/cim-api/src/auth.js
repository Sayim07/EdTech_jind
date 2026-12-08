// Accounts: email + password, or "Sign in with Google".
//
// Cloudflare's free plan allows very little processing time per request, so the slow part of
// password hashing (PBKDF2) runs in the visitor's browser. The server receives that derived key,
// never the password, and stores only a salted SHA-256 of it. Guessing a stolen hash still costs
// the full PBKDF2 work per guess.
import { HttpError, body, clearAttempts, rateLimit, randomHex, recordAttempt, sameString, sha256 } from './http.js';
import { getDoc, putStatement } from './store.js';
import { mailReady, sendMail, siteLink } from './mail.js';
import { ROLES, isTeacher } from './roles.js';
import { siteSettings } from './access.js';
import { googlePerson } from './google.js';

const SESSION_MS = 30 * 24 * 60 * 60 * 1000;
const RESET_MS = 60 * 60 * 1000;
const KEY = /^[0-9a-f]{64}$/;
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

const normal = (email) => String(email || '').trim().toLowerCase();
const stored = (salt, key) => sha256(`${salt}:${key}`);

export const publicUser = (u) => ({
  uid: u.id,
  email: u.email,
  displayName: u.name || null,
  photoURL: u.photo_url || null,
  role: u.role,
  verified: Boolean(u.verified),
  refCode: u.ref_code || null,
  phone: u.phone || null,
  areas: u.areas || null,
  mustVerify: Boolean(u.must_verify),
});

const bearer = (request) => (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');

export async function currentUser(env, request) {
  const token = bearer(request);
  if (!token) return null;
  const user = await env.DB.prepare(
    "SELECT u.id, u.email, u.name, u.photo_url, u.role, u.verified, u.ref_code, u.phone, p.value AS areas, m.key IS NOT NULL AS must_verify FROM sessions s JOIN users u ON u.id = s.user_id LEFT JOIN settings p ON p.key = 'areas:' || u.id LEFT JOIN settings m ON m.key = 'mustverify:' || u.id LEFT JOIN settings d ON d.key = 'disabled:' || u.id WHERE s.token_hash = ? AND s.expires_at > ? AND d.key IS NULL",
  )
    .bind(await sha256(token), Date.now())
    .first();
  return user && { ...user, areas: readAreas(user) };
}

/** The saved list of areas, for teachers only; null means all of them. */
const readAreas = (user) => (user.role === 'faculty' && user.areas ? JSON.parse(user.areas) : null);

async function areasOf(env, user) {
  if (user.role !== 'faculty') return null;
  const row = await env.DB.prepare('SELECT value FROM settings WHERE key = ?').bind(`areas:${user.id}`).first();
  return readAreas({ role: user.role, areas: row?.value });
}

/** "Chrome on Android" and the like, for the list of signed-in devices. */
function deviceName(request) {
  const ua = request?.headers.get('User-Agent') || '';
  if (ua.startsWith('CIMIndiaApp')) return `CIM India app on ${ua.includes('iPhone') ? 'iPhone' : 'Android'}`;
  const browser = ['Edg', 'OPR', 'Firefox', 'Chrome', 'Safari'].find((b) => ua.includes(b)) || 'Browser';
  const system = ['Android', 'iPhone', 'iPad', 'Windows', 'Mac OS', 'Linux'].find((s) => ua.includes(s)) || 'a device';
  return `${browser.replace('Edg', 'Edge').replace('OPR', 'Opera')} on ${system}`;
}

const hasFlag = async (env, key) => Boolean(await env.DB.prepare('SELECT 1 FROM settings WHERE key = ?').bind(key).first());

async function startSession(env, user, request) {
  if (await hasFlag(env, `disabled:${user.id}`)) throw new HttpError(403, 'This account has been switched off. Contact CIM India.', 'auth/user-disabled');
  const token = randomHex(32);
  // Students and parents may stay signed in on a few devices only, so logins are not shared around
  const limit = isTeacher(user) ? 8 : Math.max(1, Number((await siteSettings(env)).maxDevices) || 2);
  await env.DB.batch([
    env.DB.prepare('INSERT INTO sessions (token_hash, user_id, expires_at, device, created_at) VALUES (?, ?, ?, ?, ?)').bind(
      await sha256(token),
      user.id,
      Date.now() + SESSION_MS,
      deviceName(request),
      Date.now(),
    ),
    env.DB.prepare(
      'DELETE FROM sessions WHERE user_id = ?1 AND token_hash NOT IN (SELECT token_hash FROM sessions WHERE user_id = ?1 ORDER BY created_at DESC, rowid DESC LIMIT ?2)',
    ).bind(user.id, limit),
  ]);
  return { token, user: publicUser({ ...user, areas: await areasOf(env, user), must_verify: await hasFlag(env, `mustverify:${user.id}`) }) };
}

async function mailToken(env, userId, kind, life) {
  const token = randomHex(32);
  await env.DB.prepare('INSERT INTO reset_tokens (kind, token_hash, user_id, expires_at) VALUES (?, ?, ?, ?)')
    .bind(kind, await sha256(token), userId, Date.now() + life)
    .run();
  return token;
}

const takeToken = async (env, token, kind) =>
  env.DB.prepare('SELECT user_id FROM reset_tokens WHERE token_hash = ? AND kind = ? AND expires_at > ?')
    .bind(await sha256(String(token || '')), kind, Date.now())
    .first();

function checkKey(key) {
  if (!KEY.test(key || '')) throw new HttpError(400, 'Use a password of at least 8 characters.', 'auth/weak-password');
}

export async function signUp(app, request) {
  const { env } = app;
  const input = await body(request);
  const email = normal(input.email);
  if (!EMAIL.test(email)) throw new HttpError(400, 'Enter a valid email address.', 'auth/invalid-email');
  checkKey(input.key);
  await rateLimit(env, `signup:${request.headers.get('CF-Connecting-IP') || 'local'}`, 20, 60 * 60 * 1000);

  if (await env.DB.prepare('SELECT 1 FROM users WHERE email = ?').bind(email).first()) {
    throw new HttpError(409, 'An account with this email already exists.', 'auth/email-already-in-use');
  }

  const salt = randomHex(16);
  // Parent accounts are switched off. Setting PARENTS=true brings back sign-up for them.
  const role = input.role === 'parent' && env.PARENTS === 'true' ? 'parent' : 'student';
  const user = { id: randomHex(14), email, name: String(input.name || '').trim().slice(0, 80), photo_url: null, role, ref_code: `REF${randomHex(3).toUpperCase()}` };
  await env.DB.batch([
    env.DB.prepare('INSERT INTO users (id, email, name, role, ref_code, password_hash, password_salt, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(
      user.id, email, user.name, user.role, user.ref_code, await stored(salt, input.key), salt, Date.now(),
    ),
    putStatement(env, `users/${user.id}`, { name: user.name, email, role: user.role, targetExams: [], createdAt: Date.now() }),
  ]);

  // The account stays closed until the address is confirmed, but only when email can actually be sent
  if (mailReady(env)) await env.DB.prepare("INSERT INTO settings (key, value) VALUES (?, '1')").bind(`mustverify:${user.id}`).run();
  const verify = await mailToken(env, user.id, 'verify', 7 * 24 * 60 * 60 * 1000);
  sendMail(app, {
    to: email,
    name: user.name,
    subject: 'Confirm your email address',
    message: 'Open this link to confirm your email address and start using your CIM India account.',
    link: siteLink(env, request, `/verify-email?token=${verify}`),
  });
  return startSession(env, user, request);
}

export async function logIn(app, request) {
  const { env } = app;
  const input = await body(request);
  const email = normal(input.email);
  const bucket = `login:${email}`;
  await rateLimit(env, bucket, 8, 15 * 60 * 1000, { record: false });

  const user = await env.DB.prepare('SELECT * FROM users WHERE email = ?').bind(email).first();
  const ok = user?.password_hash && KEY.test(input.key || '') && sameString(await stored(user.password_salt, input.key), user.password_hash);
  if (!ok) {
    await recordAttempt(env, bucket);
    throw new HttpError(401, 'Incorrect email or password.', 'auth/invalid-credential');
  }
  await clearAttempts(env, bucket);
  return startSession(env, user, request);
}

/**
 * Log in, or sign up, with a Google token. Google has proved the address. So when an account with
 * it never confirmed the address, whoever set its password may be someone else: the password and
 * the open logins go, and the owner of the address takes the account.
 */
export async function googleLogIn(app, request) {
  const { env } = app;
  await rateLimit(env, `google:${request.headers.get('CF-Connecting-IP') || 'local'}`, 40, 60 * 60 * 1000);
  const { email, name } = await googlePerson(env, (await body(request)).credential);

  let user = await env.DB.prepare('SELECT * FROM users WHERE email = ?').bind(email).first();
  if (!user) {
    user = { id: randomHex(14), email, name, photo_url: null, role: 'student', ref_code: `REF${randomHex(3).toUpperCase()}`, verified: 1 };
    await env.DB.batch([
      env.DB.prepare('INSERT INTO users (id, email, name, role, ref_code, verified, created_at) VALUES (?, ?, ?, ?, ?, 1, ?)').bind(
        user.id, email, name, user.role, user.ref_code, Date.now(),
      ),
      putStatement(env, `users/${user.id}`, { name, email, role: user.role, targetExams: [], createdAt: Date.now() }),
    ]);
    welcome(app, request, user);
  } else if (!user.verified && user.password_hash && isTeacher(user)) {
    // Never remove a staff password this way: the staff pages are entered with it
    throw new HttpError(403, 'This is a staff account. Log in with your password.', 'auth/operation-not-allowed');
  } else if (!user.verified) {
    await env.DB.batch([
      openStatement(env, user.id),
      env.DB.prepare('UPDATE users SET verified = 1, password_hash = NULL, password_salt = NULL WHERE id = ?').bind(user.id),
      env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(user.id),
      env.DB.prepare('DELETE FROM reset_tokens WHERE user_id = ?').bind(user.id),
    ]);
    user = { ...user, verified: 1 };
    welcome(app, request, user);
  }
  return startSession(env, user, request);
}

export async function logOut(app, request) {
  await app.env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(bearer(request))).run();
  return { ok: true };
}

export function me(app) {
  return { user: app.user ? publicUser(app.user) : null };
}

/** Name and photo of the signed-in person. */
export async function updateAccount(app, request) {
  const { env, user } = app;
  if (!user) throw new HttpError(401, 'Please log in.');
  const input = await body(request);
  const name = input.displayName === undefined ? user.name : String(input.displayName || '').slice(0, 80);
  const photo = input.photoURL === undefined ? user.photo_url : String(input.photoURL || '').slice(0, 300000);
  await env.DB.prepare('UPDATE users SET name = ?, photo_url = ? WHERE id = ?').bind(name, photo, user.id).run();
  return { user: publicUser({ ...user, name, photo_url: photo }) };
}

export async function forgotPassword(app, request) {
  const { env } = app;
  const email = normal((await body(request)).email);
  if (!EMAIL.test(email)) throw new HttpError(400, 'Enter a valid email address.', 'auth/invalid-email');
  await rateLimit(env, `forgot:${email}`, 3, 15 * 60 * 1000);

  const user = await env.DB.prepare('SELECT * FROM users WHERE email = ?').bind(email).first();
  // The answer is the same either way, so nobody can use this to find out who has an account
  if (user) {
    const token = await mailToken(env, user.id, 'reset', RESET_MS);
    sendMail(app, {
      to: email,
      name: user.name,
      subject: 'Set a new CIM India password',
      message: 'Open this link within one hour to choose a new password. If you did not ask for it, ignore this email.',
      link: siteLink(env, request, `/student/reset-password?token=${token}&email=${encodeURIComponent(email)}`),
    });
  }
  return { ok: true };
}

/** Once an address is proved for the first time: open the account and say hello. */
function welcome(app, request, person) {
  const path = person.role === 'student' || person.role === 'parent' ? '/student/login' : `/${person.role}/login`;
  sendMail(app, {
    to: person.email,
    name: person.name,
    subject: 'Welcome to Central Institute of Management',
    message: 'Hello and welcome! Your email is confirmed and your account is ready. Sign in here:',
    link: siteLink(app.env, request, path),
  });
}

const openStatement = (env, userId) => env.DB.prepare('DELETE FROM settings WHERE key = ?').bind(`mustverify:${userId}`);

export async function resetPassword(app, request) {
  const { env } = app;
  const { token, key } = await body(request);
  checkKey(key);
  const row = await takeToken(env, token, 'reset');
  if (!row) throw new HttpError(400, 'This link has expired. Ask for a new one.', 'auth/expired-action-code');

  const before = await env.DB.prepare('SELECT verified FROM users WHERE id = ?').bind(row.user_id).first();
  const salt = randomHex(16);
  await env.DB.batch([
    openStatement(env, row.user_id),
    env.DB.prepare('UPDATE users SET password_hash = ?, password_salt = ?, verified = 1 WHERE id = ?').bind(await stored(salt, key), salt, row.user_id),
    env.DB.prepare('DELETE FROM reset_tokens WHERE user_id = ?').bind(row.user_id),
    env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(row.user_id),
  ]);
  const user = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(row.user_id).first();
  await clearAttempts(env, `login:${user.email.toLowerCase()}`);
  if (!before.verified) welcome(app, request, user);
  return startSession(env, user, request);
}

export async function setRole(env, userId, role) {
  const value = role === 'user' ? 'student' : role;
  if (!ROLES.includes(value)) throw new HttpError(400, `Role must be one of: ${ROLES.join(', ')}.`);
  const done = await env.DB.prepare('UPDATE users SET role = ? WHERE id = ?').bind(value, userId).run();
  if (!done.meta.changes) throw new HttpError(404, 'That person has no account.');
  // Someone made staff by an admin does not have to confirm their email first
  if (value !== 'student' && value !== 'parent') await openStatement(env, userId).run();
  const profile = await getDoc(env, `users/${userId}`);
  await putStatement(env, `users/${userId}`, { ...(profile || {}), role: value }).run();
}

export async function sendVerification(app, request) {
  const { env, user } = app;
  if (!user) throw new HttpError(401, 'Please log in.');
  await rateLimit(env, `verify:${user.id}`, 3, 60 * 60 * 1000);
  const token = await mailToken(env, user.id, 'verify', 7 * 24 * 60 * 60 * 1000);
  sendMail(app, { to: user.email, name: user.name, subject: 'Confirm your email address', message: 'Open this link to confirm your email.', link: siteLink(env, request, `/verify-email?token=${token}`) });
  return { ok: true };
}

export async function verifyEmail(app, request) {
  const { env } = app;
  const row = await takeToken(env, (await body(request)).token, 'verify');
  if (!row) throw new HttpError(400, 'This link has expired. Ask for a new one.', 'auth/expired-action-code');
  const person = await env.DB.prepare('SELECT email, name, role, verified FROM users WHERE id = ?').bind(row.user_id).first();
  await env.DB.batch([
    openStatement(env, row.user_id),
    env.DB.prepare('UPDATE users SET verified = 1 WHERE id = ?').bind(row.user_id),
    env.DB.prepare("DELETE FROM reset_tokens WHERE user_id = ? AND kind = 'verify'").bind(row.user_id),
  ]);
  if (!person.verified) welcome(app, request, person);
  return { ok: true };
}

export async function listSessions(app, request) {
  if (!app.user) throw new HttpError(401, 'Please log in.');
  const current = await sha256(bearer(request));
  const { results } = await app.env.DB.prepare('SELECT token_hash, device, created_at FROM sessions WHERE user_id = ? ORDER BY created_at DESC').bind(app.user.id).all();
  return { sessions: results.map((s) => ({ id: s.token_hash.slice(0, 16), device: s.device || 'A device', since: s.created_at, current: s.token_hash === current })) };
}

export async function endSession(app, request) {
  if (!app.user) throw new HttpError(401, 'Please log in.');
  const id = String((await body(request)).id || '');
  if (!/^[0-9a-f]{16}$/.test(id)) throw new HttpError(400, 'Unknown device.');
  await app.env.DB.prepare('DELETE FROM sessions WHERE user_id = ? AND substr(token_hash, 1, 16) = ?').bind(app.user.id, id).run();
  return { ok: true };
}

const PERSONAL = ['results', 'progress', 'submissions', 'testAttempts', 'enrollments', 'seriesAccess', 'notes', 'batchMembers', 'reviews', 'certificates', 'certificateDue', 'fees'];

/** "Delete my account". Paid invoices are kept, because accounting law needs them. */
export async function deleteAccount(app, request) {
  const { env, user } = app;
  if (!user) throw new HttpError(401, 'Please log in.');
  if (isTeacher(user)) throw new HttpError(403, 'Ask an admin to remove a staff account.');
  const { key, credential } = await body(request);
  await rateLimit(env, `delete:${user.id}`, 5, 60 * 60 * 1000);
  // Proof that it is really them: their password, or signing in to the same Google address again
  if (credential) {
    if ((await googlePerson(env, credential)).email !== user.email.toLowerCase()) {
      throw new HttpError(401, 'That is a different Google account.', 'auth/invalid-credential');
    }
  } else {
    const row = await env.DB.prepare('SELECT password_hash, password_salt FROM users WHERE id = ?').bind(user.id).first();
    if (!row?.password_hash || !KEY.test(key || '') || !sameString(await stored(row.password_salt, key), row.password_hash)) {
      throw new HttpError(401, 'That password is not correct.', 'auth/invalid-credential');
    }
  }
  await env.DB.batch(removalStatements(env, user.id));
  return { ok: true };
}

/** Everything that goes when an account is removed. */
export function removalStatements(env, userId) {
  return [
    env.DB.prepare("DELETE FROM settings WHERE key IN (?, ?, ?)").bind(`areas:${userId}`, `disabled:${userId}`, `mustverify:${userId}`),
    env.DB.prepare(`DELETE FROM docs WHERE collection IN (${PERSONAL.map(() => '?').join(',')}) AND json_extract(data, '$.userId') = ?`).bind(...PERSONAL, userId),
    env.DB.prepare("DELETE FROM docs WHERE collection = 'users' AND id = ?").bind(userId),
    env.DB.prepare('DELETE FROM photos WHERE path >= ? AND path < ?').bind(`proctoring/${userId}/`, `proctoring/${userId}0`),
    env.DB.prepare("UPDATE messages SET name = 'Deleted account', text = '(deleted)' WHERE user_id = ?").bind(userId),
    env.DB.prepare('DELETE FROM notices WHERE user_id = ?').bind(userId),
    env.DB.prepare('DELETE FROM chat_seen WHERE user_id = ?').bind(userId),
    env.DB.prepare('DELETE FROM parent_links WHERE parent_id = ?1 OR student_id = ?1').bind(userId),
    env.DB.prepare('DELETE FROM push_subs WHERE user_id = ?').bind(userId),
    env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(userId),
    env.DB.prepare('DELETE FROM reset_tokens WHERE user_id = ?').bind(userId),
    env.DB.prepare('DELETE FROM users WHERE id = ?').bind(userId),
  ];
}
