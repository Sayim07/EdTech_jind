// Chat: a student or parent with a teacher, a group for each course and batch, and doubts
// under each lesson. The screens ask for new messages every few seconds (works on the free plan).
import { HttpError, rateLimit } from '../http.js';
import { getDoc, newId, queryDocs } from '../store.js';
import { can, isAdmin, isTeacher } from '../roles.js';
import { hasCourse, noticeStatement } from '../access.js';

const STAFF = ['faculty', 'admin', 'developer'];

const need = (app) => {
  if (!app.user) throw new HttpError(401, 'Please log in.');
  return app.user;
};
const refuse = () => new HttpError(403, 'You are not part of this chat.');

async function openRoom(app, room) {
  const user = need(app);
  if (isTeacher(user) && !can(user, 'chat')) throw refuse();
  const [kind, a, b] = String(room || '').split(':');
  if (!a || String(room).length > 160) throw new HttpError(400, 'Unknown chat.');
  if (kind === 'dm' && b) {
    if (user.id !== a && user.id !== b && !isAdmin(user)) throw refuse();
    return { kind, member: a, staff: b };
  }
  if (kind === 'course' || (kind === 'lesson' && b)) {
    if (!isTeacher(user) && !(await hasCourse(app.env, user.id, a))) throw refuse();
    return { kind };
  }
  if (kind === 'batch') {
    if (!isTeacher(user) && !(await getDoc(app.env, `batchMembers/${a}_${user.id}`))) throw refuse();
    return { kind };
  }
  throw new HttpError(400, 'Unknown chat.');
}

async function getUsers(env, ids) {
  if (!ids.length) return new Map();
  const { results } = await env.DB.prepare(`SELECT id, name, email, role FROM users WHERE id IN (${ids.map(() => '?').join(',')})`)
    .bind(...ids)
    .all();
  return new Map(results.map((u) => [u.id, u]));
}

/** Every chat this person can open, newest first, with unread counts. */
export async function chatRooms(app) {
  const user = need(app);
  const { env } = app;
  const staff = isTeacher(user);
  if (staff && !can(user, 'chat')) return { rooms: [], teachers: [] };
  const rooms = new Map();
  const add = (id, title, kind) => rooms.set(id, { id, title, kind, lastAt: 0, last: '', unread: 0 });

  if (staff) {
    (await queryDocs(env, 'courses', { limit: 40 })).forEach((c) => add(`course:${c.id}`, c.data.title, 'course'));
    (await queryDocs(env, 'batches', { limit: 40 })).forEach((c) => add(`batch:${c.id}`, c.data.name, 'batch'));
  } else {
    (await queryDocs(env, 'enrollments', { where: [['userId', '==', user.id]], limit: 40 })).forEach((e) =>
      add(`course:${e.data.courseId}`, e.data.courseTitle || 'Course', 'course'),
    );
    (await queryDocs(env, 'batchMembers', { where: [['userId', '==', user.id]], limit: 20 })).forEach((m) =>
      add(`batch:${m.data.batchId}`, m.data.batchName || 'Batch', 'batch'),
    );
  }

  const side = staff ? "room LIKE 'dm:%:' || ?1" : "room LIKE 'dm:' || ?1 || ':%'";
  const direct = await env.DB.prepare(`SELECT DISTINCT room FROM messages WHERE ${side} LIMIT 60`).bind(user.id).all();
  const other = (room) => room.split(':')[staff ? 1 : 2];

  if (direct.results.length) {
    const people = await getUsers(env, direct.results.map((r) => other(r.room)));
    direct.results.forEach(({ room }) => {
      const p = people.get(other(room));
      add(room, p ? `${p.name || p.email}${p.role === 'parent' ? ' (parent)' : ''}` : 'Former member', 'direct');
    });
  }

  const teachers = staff
    ? []
    : (
        await env.DB.prepare(
          `SELECT u.id, u.name, u.role FROM users u LEFT JOIN settings p ON p.key = 'areas:' || u.id
            WHERE u.role = 'admin' OR (u.role = 'faculty' AND (p.value IS NULL OR p.value LIKE '%"chat"%'))
            ORDER BY u.role DESC, u.name LIMIT 30`,
        ).all()
      ).results.map((t) => ({ id: t.id, name: t.name || 'Teacher', role: t.role }));

  const ids = [...rooms.keys()].slice(0, 90);
  if (ids.length) {
    const marks = ids.map((_, i) => `?${i + 2}`).join(',');
    const { results } = await env.DB.prepare(
      `SELECT m.room AS room, MAX(m.at) AS lastAt, m.text AS last,
              SUM(CASE WHEN m.at > COALESCE(s.at, 0) AND m.user_id != ?1 THEN 1 ELSE 0 END) AS unread
         FROM messages m LEFT JOIN chat_seen s ON s.room = m.room AND s.user_id = ?1
        WHERE m.room IN (${marks}) GROUP BY m.room`,
    )
      .bind(user.id, ...ids)
      .all();
    results.forEach((r) => Object.assign(rooms.get(r.room), { lastAt: r.lastAt, last: String(r.last).slice(0, 80), unread: r.unread }));
  }

  return { rooms: [...rooms.values()].sort((a, b) => b.lastAt - a.lastAt || String(a.title).localeCompare(String(b.title))), teachers };
}

export async function chatMessages(app, { room, after = 0 }) {
  await openRoom(app, room);
  const { env, user } = app;
  const { results } = await env.DB.prepare(
    'SELECT id, at, user_id AS userId, name, role, text FROM messages WHERE room = ? AND at > ? ORDER BY at DESC LIMIT 100',
  )
    .bind(room, Number(after) || 0)
    .all();
  if (results.length) {
    await env.DB.prepare('INSERT INTO chat_seen (user_id, room, at) VALUES (?, ?, ?) ON CONFLICT (user_id, room) DO UPDATE SET at = excluded.at')
      .bind(user.id, room, results[0].at)
      .run();
  }
  return { messages: results.reverse() };
}

export async function chatSend(app, { room, text }) {
  const info = await openRoom(app, room);
  const { env, user } = app;
  const clean = String(text || '').trim().slice(0, 1000);
  if (!clean) throw new HttpError(400, 'Write a message first.');
  await rateLimit(env, `chat:${user.id}`, 20, 60 * 1000);

  let people;
  if (info.kind === 'dm') {
    people = await getUsers(env, [info.member, info.staff]);
    if (!people.get(info.member) || !STAFF.includes(people.get(info.staff)?.role)) throw new HttpError(404, 'That person cannot be messaged.');
  }

  const message = { id: newId(), at: Date.now(), userId: user.id, name: user.name || user.email, role: user.role, text: clean };
  const statements = [
    env.DB.prepare('INSERT INTO messages (id, room, at, user_id, name, role, text) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(
      message.id,
      room,
      message.at,
      user.id,
      message.name,
      user.role,
      clean,
    ),
  ];
  if (info.kind === 'dm') {
    const to = user.id === info.member ? info.staff : info.member;
    // Each person is sent to the chat page of their own area
    const role = people.get(to).role;
    const area = `/${STAFF.includes(role) || role === 'parent' ? role : 'student'}/chat`;
    statements.push(noticeStatement(env, to, `Message from ${message.name}`, clean.slice(0, 120), `${area}?room=${room}`));
  }
  await env.DB.batch(statements);
  return { message };
}
