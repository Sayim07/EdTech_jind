// Runs the real Worker in Node, with SQLite standing in for D1 and a Map for KV.
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import worker from '../src/index.js';

function d1(db) {
  const statement = (sql, args = []) => ({
    bind: (...values) => statement(sql, values),
    first: async () => db.prepare(sql).get(...args) ?? null,
    all: async () => ({ results: db.prepare(sql).all(...args) }),
    run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...args).changes) } }),
  });
  return { prepare: (sql) => statement(sql), batch: async (list) => Promise.all(list.map((s) => s.run())) };
}

function kv() {
  const map = new Map();
  return {
    put: async (key, value, { metadata } = {}) => void map.set(key, { value, metadata }),
    getWithMetadata: async (key) => {
      const hit = map.get(key);
      return { value: hit ? new Response(hit.value).body : null, metadata: hit?.metadata };
    },
    delete: async (key) => void map.delete(key),
  };
}

export const key = (password) => Buffer.from(password.padEnd(32, '.').slice(0, 32)).toString('hex');

export function startApp(vars = {}) {
  const db = new DatabaseSync(':memory:');
  db.exec(fs.readFileSync(new URL('../schema.sql', import.meta.url), 'utf8'));
  const env = { DB: d1(db), FILES: kv(), DEV: 'true', ...vars };
  const waiting = [];

  async function call(method, path, { token, json, raw, headers = {} } = {}) {
    const res = await worker.fetch(
      new Request(`http://localhost:8787/api${path}`, {
        method,
        headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(json ? { 'Content-Type': 'application/json' } : {}), ...headers },
        body: json ? JSON.stringify(json) : raw,
      }),
      env,
      { waitUntil: (p) => waiting.push(p) },
    );
    const type = res.headers.get('Content-Type') || '';
    return { status: res.status, body: type.includes('json') ? await res.json() : await res.text() };
  }

  async function account(email, role = 'student') {
    const made = await call('POST', '/auth/sign-up', { json: { email, key: key('password-1'), name: email.split('@')[0] } });
    if (role !== 'student') db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, made.body.user.uid);
    return { token: made.body.token, id: made.body.user.uid, email };
  }

  const write = (who, ops) => call('POST', '/db/write', { token: who?.token, json: { ops } });
  const set = (who, path, data, merge) => write(who, [{ type: 'set', path, data, merge }]);
  const get = (who, path) => call('POST', '/db/get', { token: who?.token, json: { path } });
  const query = (who, path, options = {}) => call('POST', '/db/query', { token: who?.token, json: { path, ...options } });
  const fn = (who, name, data) => call('POST', `/fn/${name}`, { token: who?.token, json: { data } });

  return { env, db, call, account, write, set, get, query, fn, settle: () => Promise.all(waiting) };
}
