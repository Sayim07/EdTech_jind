-- CIM India on Cloudflare D1.

CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name          TEXT,
  photo_url     TEXT,
  role          TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'parent', 'faculty', 'admin', 'developer')),
  phone         TEXT,
  verified      INTEGER NOT NULL DEFAULT 0,
  -- A student gives parent_code to a parent; ref_code is the one they share with friends
  parent_code   TEXT,
  ref_code      TEXT,
  -- Empty for accounts brought over from the old system: they set a password through "Forgot password"
  password_hash TEXT,
  password_salt TEXT,
  created_at    INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  device     TEXT,
  created_at INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

-- "reset" (choose a password) or "verify" (confirm the email address)
CREATE TABLE IF NOT EXISTS reset_tokens (
  kind       TEXT NOT NULL DEFAULT 'reset',
  token_hash TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);

-- Counts attempts for rate limits (wrong passwords, reset mails, contact form)
CREATE TABLE IF NOT EXISTS attempts (
  bucket TEXT NOT NULL,
  at     INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_attempts ON attempts(bucket, at);

-- Every other record is a JSON document, addressed like "courses/<id>/lessons/<id>".
-- `collection` is the path without the last id.
CREATE TABLE IF NOT EXISTS docs (
  collection TEXT NOT NULL,
  id         TEXT NOT NULL,
  data       TEXT NOT NULL,
  updated_at INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (collection, id)
);
CREATE INDEX IF NOT EXISTS idx_docs_chapter ON docs(collection, json_extract(data, '$.chapter'));
CREATE INDEX IF NOT EXISTS idx_docs_topic ON docs(collection, json_extract(data, '$.topic'));
CREATE INDEX IF NOT EXISTS idx_docs_subject ON docs(collection, json_extract(data, '$.subject'));
CREATE INDEX IF NOT EXISTS idx_docs_user ON docs(collection, json_extract(data, '$.userId'));
CREATE INDEX IF NOT EXISTS idx_docs_test ON docs(collection, json_extract(data, '$.testId'));

-- Proctoring photos live here and not in KV: the free plan allows 100,000 database writes a day
-- but only 1,000 KV saves, and one hour-long test takes about 45 photos. Deleted after PHOTO_DAYS.
CREATE TABLE IF NOT EXISTS photos (
  path TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  data BLOB NOT NULL,
  at   INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_photos_at ON photos(at);

-- Chat: "dm:<person>:<staff>", "course:<id>", "lesson:<course>:<lesson>", "batch:<id>"
CREATE TABLE IF NOT EXISTS messages (
  id      TEXT PRIMARY KEY,
  room    TEXT NOT NULL,
  at      INTEGER NOT NULL,
  user_id TEXT NOT NULL,
  name    TEXT,
  role    TEXT,
  text    TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_messages_room ON messages(room, at);

CREATE TABLE IF NOT EXISTS chat_seen (
  user_id TEXT NOT NULL,
  room    TEXT NOT NULL,
  at      INTEGER NOT NULL,
  PRIMARY KEY (user_id, room)
);

-- Personal notifications (the bell)
CREATE TABLE IF NOT EXISTS notices (
  user_id TEXT NOT NULL,
  at      INTEGER NOT NULL,
  title   TEXT NOT NULL,
  body    TEXT,
  link    TEXT
);
CREATE INDEX IF NOT EXISTS idx_notices ON notices(user_id, at);

CREATE TABLE IF NOT EXISTS parent_links (
  parent_id  TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (parent_id, student_id)
);

-- What staff changed, and when
CREATE TABLE IF NOT EXISTS audit (
  at      INTEGER NOT NULL,
  user_id TEXT NOT NULL,
  name    TEXT,
  action  TEXT NOT NULL,
  target  TEXT
);
CREATE INDEX IF NOT EXISTS idx_audit ON audit(at);

CREATE TABLE IF NOT EXISTS push_subs (
  endpoint TEXT PRIMARY KEY,
  user_id  TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  at       INTEGER NOT NULL
);

-- Questions already placed in the vector index
CREATE TABLE IF NOT EXISTS search_index (
  id         TEXT PRIMARY KEY,
  indexed_at INTEGER NOT NULL
);

-- Emails the app tried to send, so problems are visible in the developer area
CREATE TABLE IF NOT EXISTS mail_log (
  at      INTEGER NOT NULL,
  to_addr TEXT NOT NULL,
  subject TEXT NOT NULL,
  status  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
