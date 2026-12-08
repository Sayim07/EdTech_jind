import test from 'node:test';
import assert from 'node:assert/strict';
import { startApp } from './helpers.mjs';

// Just enough of an R2 bucket, including ranged reads
function bucket() {
  const map = new Map();
  return {
    put: async (key, value, { httpMetadata }) => void map.set(key, { bytes: Buffer.from(value), httpMetadata }),
    get: async (key, { range } = {}) => {
      const hit = map.get(key);
      if (!hit) return null;
      const end = range?.length ? range.offset + range.length : hit.bytes.length;
      return { body: new Response(range ? hit.bytes.subarray(range.offset, end) : hit.bytes).body, httpMetadata: hit.httpMetadata, size: hit.bytes.length };
    },
    head: async (key) => map.get(key) ?? null,
    delete: async (key) => void map.delete(key),
  };
}

test('course media: large audio is accepted with R2, plays in the page and can be read in parts', async () => {
  const app = startApp({ BUCKET: bucket() });
  const admin = await app.account('admin@t.test', 'admin');
  const student = await app.account('student@t.test');
  const path = '/files/courses/c1/l1/talk.m4a';

  const up = await app.call('PUT', path, { token: admin.token, raw: Buffer.from('0123456789'), headers: { 'Content-Type': 'audio/mp4' } });
  assert.equal(up.status, 200);
  assert.equal((await app.call('GET', path, { token: student.token })).status, 403, 'not enrolled');

  const whole = await app.call('GET', path, { token: admin.token });
  assert.equal(whole.status, 200);
  assert.equal(whole.body, '0123456789');
  const part = await app.call('GET', path, { token: admin.token, headers: { Range: 'bytes=2-5' } });
  assert.equal(part.status, 206);
  assert.equal(part.body, '2345');
  const rest = await app.call('GET', path, { token: admin.token, headers: { Range: 'bytes=7-' } });
  assert.equal(rest.body, '789');
});
