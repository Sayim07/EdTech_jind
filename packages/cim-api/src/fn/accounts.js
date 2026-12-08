// Switching accounts off and removing them, for students and staff alike.
import { HttpError } from '../http.js';
import { isAdmin } from '../roles.js';
import { auditStatement } from '../access.js';
import { removalStatements } from '../auth.js';
import { sendMail } from '../mail.js';

const needAdmin = (app) => {
  if (!app.user) throw new HttpError(401, 'Please log in.');
  if (!isAdmin(app.user)) throw new HttpError(403, 'Only an admin can do this.');
  return app.user;
};

async function target(app, userId) {
  const admin = needAdmin(app);
  if (userId === admin.id) throw new HttpError(400, 'You cannot do this to your own account.');
  const person = await app.env.DB.prepare('SELECT id, email, name, role FROM users WHERE id = ?').bind(String(userId || '')).first();
  if (!person) throw new HttpError(404, 'That person has no account.');
  return { admin, person };
}

export async function disabledAccounts(app) {
  needAdmin(app);
  const { results } = await app.env.DB.prepare("SELECT key FROM settings WHERE key >= 'disabled:' AND key < 'disabled;'").all();
  return { ids: results.map((r) => r.key.slice('disabled:'.length)) };
}

/** A switched-off account is signed out everywhere and cannot log in. Nothing is deleted. */
export async function setAccountState(app, { userId, disabled }) {
  const { admin, person } = await target(app, userId);
  const { env } = app;
  const key = `disabled:${person.id}`;
  const statements = disabled
    ? [
        env.DB.prepare("INSERT INTO settings (key, value) VALUES (?, '1') ON CONFLICT (key) DO NOTHING").bind(key),
        env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(person.id),
        env.DB.prepare('DELETE FROM push_subs WHERE user_id = ?').bind(person.id),
      ]
    : [env.DB.prepare('DELETE FROM settings WHERE key = ?').bind(key)];
  statements.push(auditStatement(env, admin, disabled ? 'account switched off' : 'account switched on', person.email));
  await env.DB.batch(statements);
  sendMail(app, {
    to: person.email,
    name: person.name,
    subject: disabled ? 'Your CIM India account is switched off' : 'Your CIM India account is switched on again',
    message: disabled ? 'You cannot sign in for now. Contact CIM India if you think this is a mistake.' : 'You can sign in again.',
  });
  return { disabled: Boolean(disabled) };
}

/** Removes the login and the person's records for good. Paid invoices are kept. */
export async function removeAccount(app, { userId }) {
  const { admin, person } = await target(app, userId);
  await app.env.DB.batch([...removalStatements(app.env, person.id), auditStatement(app.env, admin, `${person.role} account deleted`, person.email)]);
  return { ok: true };
}
