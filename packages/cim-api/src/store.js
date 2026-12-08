// A small document database on top of D1. Paths look like "courses/<id>/lessons/<id>".
import { HttpError, randomHex } from './http.js';

const ID_LIMIT = 90; // D1 allows 100 bound values per statement

export const newId = () => randomHex(10);

export function segmentsOf(path, kind) {
  const parts = String(path || '').split('/');
  const even = parts.length % 2 === 0;
  if (!path || parts.some((p) => !p || p === '.' || p === '..') || (kind === 'doc' ? !even : even)) {
    throw new HttpError(400, 'Bad path.');
  }
  return parts;
}

export function splitDoc(path) {
  const parts = segmentsOf(path, 'doc');
  return { collection: parts.slice(0, -1).join('/'), id: parts.at(-1) };
}

export async function getDoc(env, path) {
  const { collection, id } = splitDoc(path);
  const row = await env.DB.prepare('SELECT data FROM docs WHERE collection = ? AND id = ?').bind(collection, id).first();
  return row ? JSON.parse(row.data) : null;
}

/** Several documents of one collection, as a Map of id -> data. */
export async function getMany(env, collection, ids) {
  const out = new Map();
  const unique = [...new Set(ids)];
  for (let i = 0; i < unique.length; i += ID_LIMIT) {
    const chunk = unique.slice(i, i + ID_LIMIT);
    const { results } = await env.DB.prepare(`SELECT id, data FROM docs WHERE collection = ? AND id IN (${chunk.map(() => '?').join(',')})`)
      .bind(collection, ...chunk)
      .all();
    results.forEach((r) => out.set(r.id, JSON.parse(r.data)));
  }
  return out;
}

const FIELD = /^[A-Za-z0-9_]+(\.[A-Za-z0-9_]+)*$/;

function column(field) {
  if (field === '__id__') return 'id';
  if (!FIELD.test(field)) throw new HttpError(400, 'Bad field name.');
  return `json_extract(data, '$.${field}')`;
}

// SQLite's JSON functions return 1 and 0 for true and false
const bindable = (v) => (typeof v === 'boolean' ? Number(v) : v);

const COMPARE = { '==': '=', '!=': '!=', '<': '<', '<=': '<=', '>': '>', '>=': '>=' };

/**
 * Runs a query and returns rows of { id, data } where data is still a JSON string,
 * so large results can be passed to the browser without parsing them.
 */
export async function queryRows(env, collection, { where = [], orderBy = [], limit, offset = 0, startAfter } = {}) {
  segmentsOf(collection, 'collection');
  const clauses = ['collection = ?'];
  const args = [collection];

  for (const [field, op, value] of where) {
    const col = column(field);
    if (op === 'in') {
      if (!Array.isArray(value) || value.length > ID_LIMIT) throw new HttpError(400, `"in" takes a list of up to ${ID_LIMIT} values.`);
      if (!value.length) clauses.push('0');
      else {
        clauses.push(`${col} IN (${value.map(() => '?').join(',')})`);
        args.push(...value.map(bindable));
      }
    } else if (op === 'array-contains') {
      clauses.push(`EXISTS (SELECT 1 FROM json_each(docs.data, '$.${field}') WHERE value = ?)`);
      args.push(bindable(value));
    } else if (op === '==' && value === null) {
      clauses.push(`${col} IS NULL`);
    } else {
      if (!COMPARE[op]) throw new HttpError(400, 'Unsupported filter.');
      clauses.push(`${col} ${COMPARE[op]} ?`);
      args.push(bindable(value));
    }
  }

  const order = orderBy.map(([field, dir]) => ({ col: column(field), desc: dir === 'desc' }));
  order.forEach((o) => clauses.push(`${o.col} IS NOT NULL`));

  if (startAfter && order.length) {
    const [{ col, desc }] = order;
    clauses.push(`(${col} ${desc ? '<' : '>'} ? OR (${col} = ? AND id > ?))`);
    args.push(bindable(startAfter.values[0]), bindable(startAfter.values[0]), String(startAfter.id));
  }

  const sort = [...order.map((o) => `${o.col} ${o.desc ? 'DESC' : 'ASC'}`), 'id ASC'].join(', ');
  const top = Number.isInteger(limit) && limit >= 0 ? limit : -1;
  const { results } = await env.DB.prepare(`SELECT id, data FROM docs WHERE ${clauses.join(' AND ')} ORDER BY ${sort} LIMIT ? OFFSET ?`)
    .bind(...args, top, Math.max(0, Number(offset) || 0))
    .all();
  return results;
}

export const queryDocs = async (env, collection, options) =>
  (await queryRows(env, collection, options)).map((r) => ({ id: r.id, data: JSON.parse(r.data) }));

export function putStatement(env, path, data) {
  const { collection, id } = splitDoc(path);
  return env.DB.prepare(
    'INSERT INTO docs (collection, id, data, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT (collection, id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at',
  ).bind(collection, id, JSON.stringify(data), Date.now());
}

export function deleteStatement(env, path) {
  const { collection, id } = splitDoc(path);
  return env.DB.prepare('DELETE FROM docs WHERE collection = ? AND id = ?').bind(collection, id);
}

const isMap = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/** set(..., { merge: true }): nested maps are merged, everything else is replaced. */
export function deepMerge(before, patch) {
  const out = { ...(before || {}) };
  for (const [key, value] of Object.entries(patch)) {
    out[key] = isMap(value) && isMap(out[key]) ? deepMerge(out[key], value) : value;
  }
  return out;
}

/** update(): a key such as "a.b" changes only that nested value. */
export function applyUpdate(before, patch) {
  const out = structuredClone(before);
  for (const [key, value] of Object.entries(patch)) {
    const parts = key.split('.');
    let at = out;
    for (const part of parts.slice(0, -1)) {
      if (!isMap(at[part])) at[part] = {};
      at = at[part];
    }
    at[parts.at(-1)] = value;
  }
  return out;
}

export const setDoc = async (env, path, data, { merge = false } = {}) =>
  putStatement(env, path, merge ? deepMerge(await getDoc(env, path), data) : data).run();

export async function updateDoc(env, path, patch) {
  const before = await getDoc(env, path);
  if (!before) throw new HttpError(404, 'That record no longer exists.');
  await putStatement(env, path, applyUpdate(before, patch)).run();
}
