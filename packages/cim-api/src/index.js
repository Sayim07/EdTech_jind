// CIM India on Cloudflare Workers: the API under /api, and the website everywhere else.
import { HttpError, body } from './http.js';
import { currentUser, deleteAccount, endSession, forgotPassword, googleLogIn, listSessions, logIn, logOut, me, resetPassword, sendVerification, signUp, updateAccount, verifyEmail } from './auth.js';
import { pushKey, pushSubscribe, pushUnsubscribe } from './push.js';
import { dbGet, dbQuery, dbWrite } from './data.js';
import { fileLink, fileStore, handleFile } from './files.js';
import { functions } from './fn/index.js';
import { razorpayWebhook } from './fn/commerce.js';
import { hasVectors, indexBatch, searchQuestions, similarQuestions } from './search.js';
import { mailReady } from './mail.js';
import { withSaved } from './config.js';
import { can, isAdmin } from './roles.js';
import { serveSite } from './site.js';

function corsHeaders(env, request) {
  const origin = request.headers.get('Origin');
  const allowed = (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim());
  if (!origin || !allowed.includes(origin)) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    Vary: 'Origin',
  };
}

const need = (app, check) => {
  if (!app.user) throw new HttpError(401, 'Please log in.');
  if (!check(app.user)) throw new HttpError(403, 'You do not have permission to do this.');
};

const seesQuestions = (user) => can(user, 'questions') || can(user, 'courses');

const routes = {
  'GET /health': async ({ env }) => {
    const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM docs WHERE collection = 'questions'").first();
    return { ok: true, questions: n.n, search: hasVectors(env) ? 'meaning' : 'words', mail: mailReady(env), payments: Boolean(env.RAZORPAY_KEY_ID), appUrl: env.APP_DOWNLOAD_URL || null, googleClientId: env.GOOGLE_CLIENT_ID || null };
  },

  // The Android app offered on the website. The key has no "/", so the file routes cannot touch it
  'GET /app/android': async ({ env }) => {
    const { value } = await env.FILES.getWithMetadata('android-app.apk', { type: 'stream' });
    if (!value) throw new HttpError(404, 'The Android app is not uploaded yet.');
    return new Response(value, {
      headers: {
        'Content-Type': 'application/vnd.android.package-archive',
        'Content-Disposition': 'attachment; filename="CIM-India.apk"',
        'Cache-Control': 'no-cache',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  },

  'POST /auth/sign-up': signUp,
  'POST /auth/login': logIn,
  'POST /auth/google': googleLogIn,
  'POST /auth/logout': logOut,
  'GET /auth/me': me,
  'POST /auth/account': updateAccount,
  'POST /auth/forgot': forgotPassword,
  'POST /auth/reset': resetPassword,
  'POST /auth/verify': verifyEmail,
  'POST /auth/verify/send': sendVerification,
  'GET /auth/sessions': listSessions,
  'POST /auth/sessions/end': endSession,
  'POST /auth/delete': deleteAccount,
  'GET /push/key': pushKey,
  'POST /push/subscribe': pushSubscribe,
  'POST /push/unsubscribe': pushUnsubscribe,

  'POST /db/get': dbGet,
  'POST /db/query': dbQuery,
  'POST /db/write': dbWrite,
  'POST /files-url': fileLink,

  'GET /search': async (app, request, url) => {
    need(app, seesQuestions);
    return searchQuestions(app.env, {
      q: (url.searchParams.get('q') || '').trim(),
      subject: url.searchParams.get('subject'),
      limit: url.searchParams.get('limit'),
    });
  },
  'GET /search/similar': async (app, request, url) => {
    need(app, seesQuestions);
    return similarQuestions(app.env, url.searchParams.get('id') || '');
  },
  'POST /developer/index': async (app) => {
    need(app, isAdmin);
    return indexBatch(app.env);
  },
  'GET /developer/mail': async (app) => {
    need(app, isAdmin);
    const { results } = await app.env.DB.prepare('SELECT at, to_addr AS "to", subject, status FROM mail_log ORDER BY at DESC LIMIT 20').all();
    return { ready: mailReady(app.env), recent: results };
  },
};

/** Once a day: remove old proctoring photos and expired logins. */
export async function cleanUp(env) {
  const now = Date.now();
  const keep = (Number(env.PHOTO_DAYS) || 14) * 24 * 60 * 60 * 1000;
  await env.DB.batch([
    env.DB.prepare('DELETE FROM photos WHERE at < ?').bind(now - keep),
    env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(now),
    env.DB.prepare('DELETE FROM reset_tokens WHERE expires_at < ?').bind(now),
    env.DB.prepare('DELETE FROM attempts WHERE at < ?').bind(now - 24 * 60 * 60 * 1000),
    env.DB.prepare('DELETE FROM notices WHERE at < ?').bind(now - 90 * 24 * 60 * 60 * 1000),
    env.DB.prepare('DELETE FROM audit WHERE at < ?').bind(now - 365 * 24 * 60 * 60 * 1000),
  ]);
}

export default {
  async scheduled(_event, env) {
    await cleanUp(env);
  },

  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname !== '/api' && !url.pathname.startsWith('/api/')) return serveSite(env, request, url);

    const cors = corsHeaders(env, request);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

    const reply = (res) => {
      const headers = new Headers(res.headers);
      Object.entries(cors).forEach(([k, v]) => headers.set(k, v));
      return new Response(res.body, { status: res.status, headers });
    };

    try {
      const app = {
        // Keys saved on the Settings page are laid over the Cloudflare ones
        env: await withSaved(env),
        baseEnv: env,
        request,
        waitUntil: ctx ? (p) => ctx.waitUntil(p) : undefined,
        fileExists: (path) => fileStore(env).exists(path),
      };
      const route = url.pathname.slice(4);

      if (route === '/razorpay/webhook' && request.method === 'POST') return await razorpayWebhook(app, request);

      app.user = await currentUser(app.env, request);
      // Until the email is confirmed, only the account endpoints know who this is
      if (app.user?.must_verify && !route.startsWith('/auth/')) app.user = null;
      let handler = routes[`${request.method} ${route}`];
      if (route.startsWith('/files/')) handler = handleFile;
      if (route.startsWith('/fn/') && request.method === 'POST') {
        const name = route.slice(4);
        if (!Object.hasOwn(functions, name)) throw new HttpError(404, 'Not found.');
        handler = async () => ({ data: await functions[name](app, (await body(request)).data || {}) });
      }
      if (!handler) throw new HttpError(404, 'Not found.');

      const out = await handler(app, request, url);
      return reply(out instanceof Response ? out : Response.json(out));
    } catch (err) {
      if (!(err instanceof HttpError)) console.error(err);
      const status = err instanceof HttpError ? err.status : 500;
      return reply(Response.json({ error: status === 500 ? 'Something went wrong.' : err.message, code: err.code || 'internal' }, { status }));
    }
  },
};
