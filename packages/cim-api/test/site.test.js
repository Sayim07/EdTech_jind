import test from 'node:test';
import assert from 'node:assert/strict';
import { shellFor } from '../src/site.js';

test('staff addresses get the staff app, everything else the student app', () => {
  for (const p of ['/admin', '/admin/courses', '/faculty/login', '/developer/system']) assert.equal(shellFor(p), '/_staff/');
  for (const p of ['/', '/student/library', '/courses', '/administrator']) assert.equal(shellFor(p), '/');
});
