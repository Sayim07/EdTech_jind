// Moves the old CIM database (Supabase Postgres) to Cloudflare D1, and its files to R2.
//
//   1. npm run migrate -- export          read Supabase, write migration/data.sql and files.json
//   2. npm run migrate -- apply           load data.sql into the local D1 (add --remote for Cloudflare)
//   3. npm run migrate -- files           copy the files into local R2 (add --remote for Cloudflare)
//
// Export needs DATABASE_URL (or DIRECT_URL) in packages/cim-api/.env. Nothing in Supabase is changed.
// The migration/ folder holds personal data: it is ignored by git; delete it afterwards.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { toSql, transform } from './transform.mjs';

const api = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const out = path.join(api, 'migration');
const [step, ...flags] = process.argv.slice(2);
const where = flags.includes('--remote') ? '--remote' : '--local';
const wrangler = (...args) => {
  const bin = path.join(path.dirname(createRequire(import.meta.url).resolve('wrangler/package.json')), 'bin/wrangler.js');
  execFileSync(process.execPath, [bin, ...args], { cwd: api, stdio: 'inherit' });
};

const TABLES = ['User', 'StaffMember', 'Course', 'Module', 'Lesson', 'LessonProgress', 'Assignment', 'Submission', 'Enrollment', 'McqTest', 'McqQuestion', 'Payment', 'Coupon', 'CouponRedemption'];

async function exportData() {
  if (fs.existsSync(path.join(api, '.env'))) process.loadEnvFile(path.join(api, '.env'));
  const url = process.env.DIRECT_URL || process.env.DATABASE_URL;
  if (!url) throw new Error('Put DIRECT_URL or DATABASE_URL (from Supabase) in packages/cim-api/.env');
  const { default: pg } = await import('pg');
  const client = new pg.Client({ connectionString: url.replace(/\?.*$/, ''), ssl: { rejectUnauthorized: false } });
  await client.connect();
  const tables = {};
  try {
    // Read-only, so nothing in the old database can be changed by mistake
    await client.query('BEGIN TRANSACTION READ ONLY');
    for (const name of TABLES) tables[name] = (await client.query(`SELECT * FROM "${name}"`)).rows;
    await client.query('COMMIT');
  } finally {
    await client.end();
  }

  const result = transform(tables);
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'data.sql'), toSql(result));
  fs.writeFileSync(path.join(out, 'files.json'), JSON.stringify(result.files, null, 2));
  fs.writeFileSync(path.join(out, 'warnings.txt'), result.warnings.join('\n'));
  console.log(TABLES.map((n) => `${n}: ${tables[n].length}`).join('\n'));
  console.log(`\n${result.users.length} accounts, ${result.docs.length} records, ${result.files.length} files, ${result.warnings.length} warnings (migration/warnings.txt).`);
}

async function copyFiles() {
  const files = JSON.parse(fs.readFileSync(path.join(out, 'files.json'), 'utf8'));
  const oldSite = process.env.OLD_APP_URL || 'https://cimindia.singhveeta.workers.dev';
  const temp = path.join(out, 'download.tmp');
  const failed = [];
  for (const [i, f] of files.entries()) {
    console.log(`${i + 1}/${files.length} ${f.key}`);
    try {
      const res = await fetch(new URL(f.source, oldSite));
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      fs.writeFileSync(temp, Buffer.from(await res.arrayBuffer()));
      wrangler('r2', 'object', 'put', `cimindia-files/${f.key}`, `--file=${temp}`, `--content-type=${f.type}`, where);
    } catch (e) {
      failed.push(`${f.source} -> ${f.key}: ${e.message}`);
    }
  }
  fs.rmSync(temp, { force: true });
  fs.writeFileSync(path.join(out, 'failed-files.txt'), failed.join('\n'));
  console.log(failed.length ? `${failed.length} files failed (migration/failed-files.txt).` : 'All files copied.');
}

if (step === 'export') await exportData();
else if (step === 'apply') wrangler('d1', 'execute', 'cimindia', where, `--file=${path.join(out, 'data.sql')}`, '-y', ...(where === '--remote' ? ['--env', 'production'] : []));
else if (step === 'files') await copyFiles();
else console.log('Use: npm run migrate -- export | apply [--remote] | files [--remote]');
