// Puts both portals into one folder, dist-site/, so a single Cloudflare Worker can serve
// the whole app on one address: /  /student  /admin  /faculty  /developer  /api
//
//   node scripts/build-site.mjs            build both portals, then assemble
//   node scripts/build-site.mjs --no-build assemble what is already built

import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const student = path.join(root, 'packages/cim-student-portal/dist');
const staff = path.join(root, 'packages/cim-admin-portal/dist');
const out = path.join(root, 'dist-site');

if (!process.argv.includes('--no-build')) {
  execSync('npx turbo run build --force', { cwd: root, stdio: 'inherit', env: { ...process.env, VITE_API_URL: '/api' } });
}

fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(student, out, { recursive: true });
// File names in assets/ carry content hashes, so the two sets cannot overwrite each other
fs.cpSync(path.join(staff, 'assets'), path.join(out, 'assets'), { recursive: true });
fs.mkdirSync(path.join(out, '_staff'));
fs.copyFileSync(path.join(staff, 'index.html'), path.join(out, '_staff/index.html'));
fs.rmSync(path.join(out, 'stats.html'), { force: true });

console.log(`Site assembled in ${path.relative(root, out)}/`);
