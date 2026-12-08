// Loads a question backup into the database.
//
//   node scripts/import-backup.mjs [backup] --apply            into the database on this computer
//   node scripts/import-backup.mjs [backup] --apply --remote   into Cloudflare (needs login)
//
// [backup] is a folder with chapters.json, topics.json and questions.json, or the single file
// saved by "Download question backup" in the question bank. Without it, the newest folder in
// backups/ is used. The backup is only read. Re-running replaces records with the same ids.

import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { recount } from '../src/questions.js';

const apiDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const backups = path.resolve(apiDir, '../../backups');
const NEWLINE = String.fromCharCode(10);

const args = process.argv.slice(2);
const apply = args.includes('--apply');
const remote = args.includes('--remote');

function newestFolder() {
  const found = fs.existsSync(backups) ? fs.readdirSync(backups).filter((d) => d.startsWith('questions-')).sort() : [];
  if (!found.length) {
    console.error('No backup found. Pass the backup file or folder: node scripts/import-backup.mjs <backup> --apply');
    process.exit(1);
  }
  return path.join(backups, found.at(-1));
}

const source = path.resolve(args.find((a) => !a.startsWith('--')) ?? newestFolder());
const json = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const single = fs.statSync(source).isFile() ? json(source) : null;
const read = (name) => (single ? single[name] || [] : json(path.join(source, `${name}.json`)));

const sql = (v) => `'${String(v).split(String.fromCharCode(0)).join('').replaceAll("'", "''")}'`;

const insert = (collection, id, data) =>
  `INSERT OR REPLACE INTO docs (collection, id, data, updated_at) VALUES (${sql(collection)}, ${sql(id)}, ${sql(data)}, 0);`;

const statements = ['CREATE TABLE IF NOT EXISTS import_parts (id TEXT PRIMARY KEY, data TEXT NOT NULL);'];
const skipped = [];
let split = 0;
const counts = {};

for (const collection of ['chapters', 'topics', 'questions']) {
  const records = read(collection);
  counts[collection] = records.length;
  for (const { id, data } of records) {
    const text = JSON.stringify(data);
    const row = insert(collection, id, text);
    // D1 takes statements up to 100 KB but rows up to 2 MB, so a question with a picture
    // pasted into it is put together in pieces first
    if (Buffer.byteLength(row) <= 90_000) statements.push(row);
    else if (Buffer.byteLength(text) < 1_900_000) {
      const chars = Array.from(text);
      statements.push(`INSERT OR REPLACE INTO import_parts (id, data) VALUES (${sql(id)}, '');`);
      for (let i = 0; i < chars.length; i += 25_000)
        statements.push(`UPDATE import_parts SET data = data || ${sql(chars.slice(i, i + 25_000).join(''))} WHERE id = ${sql(id)};`);
      statements.push(`INSERT OR REPLACE INTO docs (collection, id, data, updated_at) SELECT ${sql(collection)}, id, data, 0 FROM import_parts WHERE id = ${sql(id)};`);
      statements.push(`DELETE FROM import_parts WHERE id = ${sql(id)};`);
      split++;
    } else skipped.push(id);
  }
}

// Chapter question counts, using the same statement as the server
const countAll = recount({ DB: { prepare: (text) => ({ bind: () => text }) } });
statements.push(`${countAll};`, 'DROP TABLE import_parts;');

const out = path.join(apiDir, '.import');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

const files = [];
let batch = [];
let bytes = 0;
const flush = () => {
  if (!batch.length) return;
  const file = path.join(out, `part-${String(files.length + 1).padStart(3, '0')}.sql`);
  fs.writeFileSync(file, batch.join(NEWLINE));
  files.push(file);
  batch = [];
  bytes = 0;
};
for (const statement of statements) {
  batch.push(statement);
  bytes += Buffer.byteLength(statement);
  if (batch.length >= 500 || bytes > 4_000_000) flush();
}
flush();

console.log(`Backup: ${counts.questions} questions, ${counts.chapters} chapters, ${counts.topics} topics (${split} large records in pieces).`);
if (skipped.length) console.log(`NOT loaded, over 2 MB each: ${skipped.join(', ')}`);

if (apply) {
  for (const file of files) {
    const rel = path.relative(apiDir, file).split(path.sep).join('/');
    execSync(`npx wrangler d1 execute cimindia ${remote ? '--remote --env production' : '--local'} --file="${rel}" -y`, {
      cwd: apiDir,
      stdio: 'pipe',
    });
    process.stdout.write('.');
  }
  console.log(`${NEWLINE}Loaded into ${remote ? 'Cloudflare' : 'the database on this computer'}.`);
}
