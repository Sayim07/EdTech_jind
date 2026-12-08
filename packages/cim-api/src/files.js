// Uploaded files. Stored in Workers KV (free, no card needed), or in R2 if a BUCKET is bound.
import { HttpError, body, hmac, randomHex, sameString } from './http.js';
import { can, isAdmin, isTeacher } from './roles.js';
import { active, hasLesson, manages } from './access.js';
import { getDoc } from './store.js';

const MB = 1024 * 1024;
const IMAGE = /^image\/(png|jpeg|gif|webp)$/;
const AUDIO = /^audio\/(mpeg|mp4|x-m4a|m4a|aac|ogg|wav|webm)$/;
const LINK_SECONDS = 60 * 60;
// What a player or picture tag has to load by address
const STREAMED = /\.(mp3|m4a|aac|ogg|wav|webm|png|jpe?g|gif|webp)$/i;
const MAX_PHOTOS = 40; // a four-hour test, with spares for resumed sessions

const photoStore = (env) => ({
  put: (path, bytes, type) =>
    env.DB.prepare('INSERT INTO photos (path, type, data, at) VALUES (?, ?, ?, ?)').bind(path, type, new Uint8Array(bytes), Date.now()).run(),
  get: async (path) => {
    const row = await env.DB.prepare('SELECT type, data FROM photos WHERE path = ?').bind(path).first();
    return row && { body: new Uint8Array(row.data), type: row.type };
  },
  exists: async (path) => Boolean(await env.DB.prepare('SELECT 1 AS found FROM photos WHERE path = ?').bind(path).first()),
  remove: (path) => env.DB.prepare('DELETE FROM photos WHERE path = ?').bind(path).run(),
});

/** Proctoring photos go to the database; every other file to KV (or R2). */
export function fileStore(env) {
  const photos = photoStore(env);
  const files = blobStore(env);
  const pick = (path) => (path.startsWith('proctoring/') ? photos : files);
  return {
    put: (path, bytes, type) => pick(path).put(path, bytes, type),
    get: (path, range) => pick(path).get(path, range),
    exists: (path) => pick(path).exists(path),
    remove: (path) => pick(path).remove(path),
  };
}

function blobStore(env) {
  if (env.BUCKET) {
    return {
      put: (path, bytes, type) => env.BUCKET.put(path, bytes, { httpMetadata: { contentType: type } }),
      // `range` is { offset, length } so audio can be scrubbed without downloading all of it
      get: async (path, range) => {
        const o = await env.BUCKET.get(path, range ? { range } : undefined);
        return o && { body: o.body, type: o.httpMetadata?.contentType, size: o.size, ranged: Boolean(range) };
      },
      exists: async (path) => Boolean(await env.BUCKET.head(path)),
      remove: (path) => env.BUCKET.delete(path),
    };
  }
  return {
    put: (path, bytes, type) => env.FILES.put(path, bytes, { metadata: { type } }),
    get: async (path) => {
      const { value, metadata } = await env.FILES.getWithMetadata(path, { type: 'stream' });
      return value && { body: value, type: metadata?.type };
    },
    exists: async (path) => {
      const { value } = await env.FILES.getWithMetadata(path, { type: 'stream' });
      value?.cancel?.();
      return Boolean(value);
    },
    remove: (path) => env.FILES.delete(path),
  };
}

function partsOf(path) {
  const parts = String(path || '').split('/');
  if (parts.length < 2 || path.length > 480 || parts.some((p) => !p || p === '.' || p === '..')) throw new HttpError(400, 'Bad file path.');
  return parts;
}

const isPublic = ([root]) => root === 'course-covers' || root === 'profiles' || root === 'site';

/** courses/{courseId}/{lessonId}/name belongs to a lesson anyone logged in may try. */
async function isPreview(env, [, courseId, lessonId, name]) {
  if (!name) return false;
  const course = await getDoc(env, `courses/${courseId}`);
  return course?.status === 'published' && (await getDoc(env, `courses/${courseId}/lessons/${lessonId}`))?.isFreePreview === true;
}

async function mayRead(app, parts) {
  const { user, env } = app;
  const [root, owner] = parts;
  if (isPublic(parts)) return true;
  if (!user) return false;
  if (root === 'papers') return true;
  if (isTeacher(user)) {
    if (root === 'submissions') return can(user, 'assignments');
    if (root === 'proctoring') return can(user, 'proctoring') || can(user, 'courses');
    return root === 'courses';
  }
  if (root === 'submissions') return owner === user.id;
  // courses/{courseId}/{lessonId}/name needs that lesson's module; any other course file needs the whole course
  if (root === 'courses') {
    if (parts.length > 3) return (await hasLesson(env, user.id, owner, parts[2])) || isPreview(env, parts);
    const grant = await getDoc(env, `enrollments/${user.id}_${owner}`);
    return active(grant) && !grant.modules;
  }
  return false;
}

/** Returns the size limit for this upload, or throws. */
async function uploadLimit(app, parts, type) {
  const { user } = app;
  const [root, owner] = parts;
  if (!user) throw new HttpError(401, 'Please log in.');
  const needImage = () => {
    if (!IMAGE.test(type)) throw new HttpError(400, 'Upload a PNG, JPG, GIF or WebP picture.');
  };
  if (root === 'courses' && can(user, 'courses')) {
    const course = isAdmin(user) ? null : await getDoc(app.env, `courses/${owner}`);
    if (course && !manages(user, course)) throw new HttpError(403, 'This is another teacher’s course.');
    // Recordings and slide decks are large. KV stops at 25 MB; with R2 the limit is the request size.
    return (app.env.BUCKET ? 95 : 24) * MB;
  }
  if (root === 'papers' && can(user, 'papers')) return 24 * MB;
  // Home page banners
  if (root === 'site' && isAdmin(user)) return needImage(), 5 * MB;
  if (root === 'course-covers' && can(user, 'courses')) return needImage(), 5 * MB;
  if (root === 'submissions' && owner === user.id) return 15 * MB;
  if (root === 'profiles' && owner === user.id) return needImage(), 5 * MB;
  // A student can add a proctoring photo but never overwrite one
  if (root === 'proctoring' && owner === user.id && parts.length === 4) {
    needImage();
    if (await fileStore(app.env).exists(parts.join('/'))) throw new HttpError(403, 'That photo was already saved.');
    // At most 10 an hour is taken; this stops a changed browser from filling the database
    const folder = parts.slice(0, 3).join('/');
    const held = await app.env.DB.prepare('SELECT COUNT(*) AS n FROM photos WHERE path >= ? AND path < ?').bind(`${folder}/`, `${folder}0`).first();
    if (held.n >= MAX_PHOTOS) throw new HttpError(429, 'The photo limit for this test has been reached.');
    return MB / 2;
  }
  throw new HttpError(403, 'You cannot upload here.');
}

async function signingSecret(env) {
  const read = () => env.DB.prepare("SELECT value FROM settings WHERE key = 'file-secret'").first();
  let row = await read();
  if (!row) {
    await env.DB.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES ('file-secret', ?)").bind(randomHex(32)).run();
    row = await read();
  }
  return row.value;
}

/** A link to a private file that works for one hour, for <a href> and <img src>. */
export async function fileLink(app, request) {
  const { path } = await body(request);
  const parts = partsOf(path);
  const base = `${new URL(request.url).origin}/api/files/${parts.map(encodeURIComponent).join('/')}`;
  if (isPublic(parts)) return { url: base };
  if (!(await mayRead(app, parts))) throw new HttpError(403, 'You cannot open this file.');
  // Course documents are read inside the site and the apps, with the login. No link that can be saved or passed on.
  if ((parts[0] === 'courses' || parts[0] === 'papers') && !STREAMED.test(path) && !isTeacher(app.user)) {
    throw new HttpError(403, 'This file can only be read here, not downloaded.');
  }
  const expires = Math.floor(Date.now() / 1000) + LINK_SECONDS;
  return { url: `${base}?expires=${expires}&signature=${await hmac(await signingSecret(app.env), `${path}\n${expires}`)}` };
}

export async function handleFile(app, request, url) {
  const path = url.pathname.slice('/api/files/'.length).split('/').map(decodeURIComponent).join('/');
  const parts = partsOf(path);
  const store = fileStore(app.env);

  if (request.method === 'PUT') {
    const type = (request.headers.get('Content-Type') || 'application/octet-stream').split(';')[0].trim();
    const limit = await uploadLimit(app, parts, type);
    if (Number(request.headers.get('Content-Length') || 0) > limit) throw new HttpError(413, `Files up to ${limit / MB} MB are allowed here.`);
    const bytes = await request.arrayBuffer();
    if (bytes.byteLength > limit) throw new HttpError(413, `Files up to ${limit / MB} MB are allowed here.`);
    await store.put(path, bytes, type);
    return { path };
  }

  if (request.method === 'DELETE') {
    const allowed = parts[0] === 'site' ? isAdmin(app.user) : can(app.user, parts[0] === 'papers' ? 'papers' : 'courses');
    if (!allowed) throw new HttpError(403, 'Only staff can delete files.');
    await store.remove(path);
    return { ok: true };
  }

  const expires = Number(url.searchParams.get('expires'));
  const signed =
    expires > Date.now() / 1000 &&
    sameString(url.searchParams.get('signature') || '', await hmac(await signingSecret(app.env), `${path}\n${expires}`));
  if (!signed && !(await mayRead(app, parts))) throw new HttpError(403, 'You cannot open this file.');

  const wanted = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get('Range') || '');
  const range = wanted && { offset: Number(wanted[1]), ...(wanted[2] ? { length: Number(wanted[2]) - Number(wanted[1]) + 1 } : {}) };
  const file = await store.get(path, range && !(range.length < 1) ? range : null);
  if (!file) throw new HttpError(404, 'File not found.');
  const type = file.type || 'application/octet-stream';
  const viewable = IMAGE.test(type) || AUDIO.test(type) || type === 'application/pdf';
  // The Android app, put up by the institute itself
  const isApk = parts[0] === 'site' && path.endsWith('.apk');
  const headers = {
    'Content-Type': viewable ? type : isApk ? 'application/vnd.android.package-archive' : 'application/octet-stream',
    'X-Content-Type-Options': 'nosniff',
    // Anything that is not a picture or PDF is downloaded, never run as a page of this site
    'Content-Disposition': `${viewable ? 'inline' : 'attachment'}; filename="${parts.at(-1).replace(/[^\w.-]+/g, '_')}"`,
    'Cache-Control': isPublic(parts) ? 'public, max-age=3600' : 'private, no-store',
  };
  if (file.size !== undefined) headers['Accept-Ranges'] = 'bytes';
  if (!file.ranged) return new Response(file.body, { headers });
  const end = Math.min(file.size, range.offset + (range.length ?? file.size)) - 1;
  headers['Content-Range'] = `bytes ${range.offset}-${end}/${file.size}`;
  return new Response(file.body, { status: 206, headers });
}
