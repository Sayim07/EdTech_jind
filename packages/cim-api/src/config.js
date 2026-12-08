// Keys and addresses the admin can change on the Settings page, without opening Cloudflare.
// A value saved there wins over the Cloudflare secret of the same name. The values live in the
// `settings` table, which the record endpoints cannot reach, and secret ones are never sent back.
import { HttpError, rateLimit } from './http.js';
import { isAdmin } from './roles.js';
import { auditStatement } from './access.js';
import { deliver, siteLink } from './mail.js';

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export const FIELDS = {
  GOOGLE_CLIENT_ID: { check: (v) => /^[\w-]+\.apps\.googleusercontent\.com$/.test(v), wants: 'a Client ID ending in .apps.googleusercontent.com' },
  RESEND_API_KEY: { secret: true },
  MAIL_FROM: { check: (v) => EMAIL.test(v), wants: 'an email address on your Resend domain' },
  ADMIN_EMAIL: { check: (v) => EMAIL.test(v), wants: 'an email address' },
  SITE_URL: { check: (v) => /^https:\/\/[^\s/?#]+$/.test(v), wants: 'an address like https://cimindia.co.in, with nothing after it' },
  APP_DOWNLOAD_URL: { check: (v) => /^https:\/\/\S+$/.test(v), wants: 'a full address starting with https://' },
  RAZORPAY_KEY_ID: {},
  RAZORPAY_KEY_SECRET: { secret: true },
  RAZORPAY_WEBHOOK_SECRET: { secret: true },
};

const FRESH_MS = 15 * 1000;
const cache = new WeakMap();

async function savedValues(env) {
  const hit = cache.get(env.DB);
  if (hit && Date.now() - hit.at < FRESH_MS) return hit.values;
  const { results } = await env.DB.prepare("SELECT key, value FROM settings WHERE key >= 'cfg:' AND key < 'cfg;'").all();
  const values = Object.fromEntries(results.map((r) => [r.key.slice(4), r.value]).filter(([name]) => Object.hasOwn(FIELDS, name)));
  cache.set(env.DB, { at: Date.now(), values });
  return values;
}

/** The environment with the saved values laid over it. */
export async function withSaved(env) {
  const values = await savedValues(env);
  if (!Object.keys(values).length) return env;
  const merged = Object.create(env);
  Object.entries(values).forEach(([name, value]) => Object.defineProperty(merged, name, { value, enumerable: true }));
  return merged;
}

const needAdmin = (app) => {
  if (!app.user) throw new HttpError(401, 'Please log in.');
  if (!isAdmin(app.user)) throw new HttpError(403, 'Only an admin can do this.');
  return app.user;
};

export async function getConfig(app) {
  needAdmin(app);
  const saved = await savedValues(app.baseEnv);
  return {
    fields: Object.entries(FIELDS).map(([name, field]) => {
      const value = String(saved[name] ?? app.baseEnv[name] ?? '');
      return {
        name,
        secret: Boolean(field.secret),
        source: saved[name] ? 'site' : value ? 'cloudflare' : null,
        value: field.secret ? '' : value,
        ending: field.secret && value.length > 8 ? value.slice(-4) : '',
      };
    }),
  };
}

/** values: new ones by name (blank ones are left alone). clear: names to take back out. */
export async function saveConfig(app, { values = {}, clear = [] }) {
  const user = needAdmin(app);
  const env = app.baseEnv;
  const statements = [];
  const changed = [];
  for (const [name, raw] of Object.entries(values)) {
    if (!Object.hasOwn(FIELDS, name)) throw new HttpError(400, 'Unknown setting.');
    let value = String(raw ?? '').trim();
    if (name === 'SITE_URL') value = value.replace(/\/+$/, '');
    if (!value) continue;
    const field = FIELDS[name];
    if (value.length > 300 || /\s/.test(value) || (field.check && !field.check(value))) {
      throw new HttpError(400, `${name} should be ${field.wants || 'one value without spaces'}.`);
    }
    statements.push(env.DB.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value').bind(`cfg:${name}`, value));
    changed.push(name);
  }
  for (const name of Array.isArray(clear) ? clear : []) {
    if (!Object.hasOwn(FIELDS, name)) continue;
    statements.push(env.DB.prepare('DELETE FROM settings WHERE key = ?').bind(`cfg:${name}`));
    changed.push(`removed ${name}`);
  }
  if (!statements.length) return { ok: true };
  // Only the names are recorded, never the values
  statements.push(auditStatement(env, user, 'keys changed', changed.join(', ')));
  await env.DB.batch(statements);
  cache.delete(env.DB);
  return { ok: true };
}

/** Sends one email now and says exactly what the email service answered. */
export async function testMail(app, { to }) {
  const user = needAdmin(app);
  const address = String(to || user.email).trim().toLowerCase();
  if (!EMAIL.test(address)) throw new HttpError(400, 'Enter an email address.');
  await rateLimit(app.env, `testmail:${user.id}`, 10, 60 * 60 * 1000);
  const status = await deliver(app.env, {
    to: address,
    name: 'there',
    subject: 'CIM India test email',
    message: 'If you can read this, email from your website works.',
    link: siteLink(app.env, app.request, '/student/login'),
  });
  return { to: address, status };
}
