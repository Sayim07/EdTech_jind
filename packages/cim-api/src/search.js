// Question search. On Cloudflare it is by meaning: Workers AI turns text into vectors and the
// Vectorize database finds the closest ones, so "ball thrown upward" can find a projectile
// question that never uses those words. Locally it falls back to plain word matching.
import { HttpError } from './http.js';
import { getMany } from './store.js';

const MODEL = '@cf/baai/bge-base-en-v1.5'; // 768 numbers per text
const BATCH = 20;

export const hasVectors = (env) => Boolean(env.AI && env.VECTORS);

export const plainText = (html) =>
  String(html ?? '')
    .replace(/<img[^>]*>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 2000);

const embed = async (env, texts) => (await env.AI.run(MODEL, { text: texts })).data;

const summary = (id, q, score) => ({
  id,
  subject: q.subject || null,
  chapter: q.chapter || null,
  topic: q.topic || null,
  difficulty: q.difficulty || null,
  type: q.type || null,
  text: plainText(q.question).slice(0, 300),
  ...(score !== undefined ? { score } : {}),
});

async function matched(env, matches) {
  const found = await getMany(env, 'questions', matches.map((m) => m.id));
  return matches.filter((m) => found.has(m.id)).map((m) => summary(m.id, found.get(m.id), m.score));
}

export async function searchQuestions(env, { q, subject, limit }) {
  if (!q) throw new HttpError(400, 'Type something to search for.');
  const top = Math.min(Math.max(Number(limit) || 20, 1), 50);

  if (hasVectors(env)) {
    const [vector] = await embed(env, [q]);
    const res = await env.VECTORS.query(vector, { topK: top, ...(subject ? { filter: { subject } } : {}) });
    return { mode: 'meaning', results: await matched(env, res.matches) };
  }

  const words = q.split(/\s+/).filter(Boolean).slice(0, 6);
  const where = ["collection = 'questions'", ...words.map(() => "json_extract(data, '$.question') LIKE ? ESCAPE '!'")];
  const args = words.map((w) => `%${w.replace(/[!%_]/g, '!$&')}%`);
  if (subject) {
    where.push("json_extract(data, '$.subject') = ?");
    args.push(subject);
  }
  const { results } = await env.DB.prepare(`SELECT id, data FROM docs WHERE ${where.join(' AND ')} LIMIT ?`).bind(...args, top).all();
  return { mode: 'words', results: results.map((r) => summary(r.id, JSON.parse(r.data))) };
}

/** Questions close in meaning to one question: useful for revision and spotting duplicates. */
export async function similarQuestions(env, id) {
  if (!hasVectors(env)) throw new HttpError(503, 'Similar questions work once the site is on Cloudflare.');
  const res = await env.VECTORS.queryById(id, { topK: 11 });
  return { results: await matched(env, res.matches.filter((m) => m.id !== id)) };
}

/** Adds the next few questions to the vector database. Call until remaining is 0. */
export async function indexBatch(env) {
  if (!hasVectors(env)) throw new HttpError(503, 'The vector database works once the site is on Cloudflare.');
  const waiting = "FROM docs d LEFT JOIN search_index s ON s.id = d.id WHERE d.collection = 'questions' AND s.id IS NULL";
  const { results } = await env.DB.prepare(
    `SELECT d.id AS id, json_extract(d.data, '$.question') AS question, json_extract(d.data, '$.subject') AS subject ${waiting} LIMIT ${BATCH}`,
  ).all();

  if (results.length) {
    const items = results.map((r) => ({ ...r, text: plainText(r.question) }));
    const withText = items.filter((r) => r.text);
    if (withText.length) {
      const vectors = await embed(env, withText.map((r) => r.text));
      await env.VECTORS.upsert(withText.map((r, i) => ({ id: r.id, values: vectors[i], metadata: { subject: r.subject || 'unknown' } })));
    }
    // Questions that are only a picture are marked too, so indexing can finish
    await env.DB.prepare(`INSERT OR REPLACE INTO search_index (id, indexed_at) VALUES ${items.map(() => '(?, ?)').join(',')}`)
      .bind(...items.flatMap((r) => [r.id, Date.now()]))
      .run();
  }
  const left = await env.DB.prepare(`SELECT COUNT(*) AS n ${waiting}`).first();
  return { indexed: results.length, remaining: left.n };
}
