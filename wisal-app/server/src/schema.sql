PRAGMA journal_mode=WAL;
PRAGMA foreign_keys=ON;

CREATE TABLE IF NOT EXISTS users(
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  email_enc TEXT NOT NULL, email_idx TEXT NOT NULL UNIQUE,
  phone_enc TEXT, phone_idx TEXT UNIQUE,
  email_verified INTEGER NOT NULL DEFAULT 0, phone_verified INTEGER NOT NULL DEFAULT 0,
  pw_hash TEXT NOT NULL,
  gender TEXT NOT NULL CHECK(gender IN('male','female')),
  name TEXT NOT NULL, birth_year INTEGER NOT NULL,
  marital TEXT NOT NULL, children INTEGER,
  height INTEGER, weight INTEGER, income INTEGER, currency TEXT, job TEXT,
  about TEXT, partner_about TEXT, marriage_json TEXT, religion TEXT, mahr TEXT,
  country TEXT, city TEXT, photo_blob TEXT,
  serious_json TEXT,
  level INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active' CHECK(status IN('active','paused','suspended','closed')),
  settings_json TEXT NOT NULL DEFAULT '{}',
  last_seen INTEGER, created_at INTEGER NOT NULL, closed_at INTEGER,
  hold INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS ix_users_disc ON users(gender,status);

CREATE TABLE IF NOT EXISTS consents(
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL, policy_version TEXT NOT NULL, ip_hash TEXT, created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions(
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE, device_hash TEXT, device_name TEXT,
  created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS devices(
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, device_hash TEXT NOT NULL, first_seen INTEGER NOT NULL,
  PRIMARY KEY(user_id, device_hash)
);
CREATE INDEX IF NOT EXISTS ix_dev ON devices(device_hash);

CREATE TABLE IF NOT EXISTS codes(
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL, code_hash TEXT NOT NULL, expires_at INTEGER NOT NULL, tries INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS favorites(
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, target_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL, PRIMARY KEY(user_id,target_id)
);
CREATE TABLE IF NOT EXISTS blocks(
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, target_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL, PRIMARY KEY(user_id,target_id)
);
CREATE TABLE IF NOT EXISTS hidden(
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, target_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY(user_id,target_id)
);
CREATE TABLE IF NOT EXISTS photo_allow(
  owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, viewer_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY(owner_id,viewer_id)
);

CREATE TABLE IF NOT EXISTS requests(
  id TEXT PRIMARY KEY, from_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, to_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  note TEXT, status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN('pending','accepted','declined','cancelled')),
  created_at INTEGER NOT NULL, answered_at INTEGER
);
CREATE INDEX IF NOT EXISTS ix_req_to ON requests(to_id,status);
CREATE INDEX IF NOT EXISTS ix_req_from ON requests(from_id,created_at);

CREATE TABLE IF NOT EXISTS conversations(
  id TEXT PRIMARY KEY, user_a TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, user_b TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  woman_spoke INTEGER NOT NULL DEFAULT 0, matched INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL,
  UNIQUE(user_a,user_b)
);
CREATE TABLE IF NOT EXISTS messages(
  id TEXT PRIMARY KEY, conv_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender_id TEXT NOT NULL, type TEXT NOT NULL CHECK(type IN('text','image','voice')),
  body_enc TEXT, blob_id TEXT, mime TEXT, duration INTEGER, one_time INTEGER NOT NULL DEFAULT 0, opened_at INTEGER,
  reply_to TEXT, flag TEXT, created_at INTEGER NOT NULL, read_at INTEGER,
  del_a INTEGER NOT NULL DEFAULT 0, del_b INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS ix_msg ON messages(conv_id,created_at);
CREATE TABLE IF NOT EXISTS ratings(
  conv_id TEXT NOT NULL, from_id TEXT NOT NULL, stars INTEGER NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY(conv_id,from_id)
);

CREATE TABLE IF NOT EXISTS posts(
  id TEXT PRIMARY KEY, author_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT, blob_id TEXT, comment_mode TEXT NOT NULL DEFAULT 'all' CHECK(comment_mode IN('all','added','chosen','none')),
  created_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS post_allowed(
  post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE, user_id TEXT NOT NULL, PRIMARY KEY(post_id,user_id)
);
CREATE TABLE IF NOT EXISTS post_likes(
  post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY(post_id,user_id)
);
CREATE TABLE IF NOT EXISTS comments(
  id TEXT PRIMARY KEY, post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, body TEXT NOT NULL, created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS reports(
  id TEXT PRIMARY KEY, reporter_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, target_id TEXT NOT NULL,
  reason TEXT NOT NULL, details TEXT, message_ids TEXT, post_id TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK(status IN('open','upheld','rejected','false_report')),
  decided_by TEXT, decision_note TEXT, created_at INTEGER NOT NULL, decided_at INTEGER
);
CREATE TABLE IF NOT EXISTS strikes(
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL, kind TEXT NOT NULL, note TEXT, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS appeals(
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, text TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK(status IN('open','accepted','rejected')), decided_by TEXT, note TEXT,
  created_at INTEGER NOT NULL, decided_at INTEGER
);
CREATE TABLE IF NOT EXISTS tickets(
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, subject TEXT NOT NULL, body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open', reply TEXT, created_at INTEGER NOT NULL, answered_at INTEGER
);
CREATE TABLE IF NOT EXISTS verifications(
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  id_blob TEXT NOT NULL, selfie_blob TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN('pending','approved','rejected')),
  decided_by TEXT, note TEXT, created_at INTEGER NOT NULL, decided_at INTEGER
);

CREATE TABLE IF NOT EXISTS admins(
  id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL, pw_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN('manager','verifier','moderator')), active INTEGER NOT NULL DEFAULT 1, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS admin_sessions(
  id TEXT PRIMARY KEY, admin_id TEXT NOT NULL REFERENCES admins(id) ON DELETE CASCADE, token_hash TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sub_codes(
  code TEXT PRIMARY KEY, days INTEGER NOT NULL, created_by TEXT NOT NULL, used_by TEXT, used_at INTEGER, created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS court_requests(
  id TEXT PRIMARY KEY, case_no TEXT NOT NULL, court TEXT NOT NULL, judge TEXT NOT NULL, scope TEXT NOT NULL,
  target_user TEXT NOT NULL, created_by TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN('pending','active','expired','rejected','closed')),
  window_until INTEGER, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS court_approvals(
  court_id TEXT NOT NULL REFERENCES court_requests(id) ON DELETE CASCADE, admin_id TEXT NOT NULL, decision TEXT NOT NULL,
  created_at INTEGER NOT NULL, PRIMARY KEY(court_id,admin_id)
);

-- سجل تدقيق مترابط بالتجزئة: أي تعديل أو حذف يكسر السلسلة ويظهر عند الفحص
CREATE TABLE IF NOT EXISTS audit(
  seq INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER NOT NULL, actor TEXT NOT NULL, action TEXT NOT NULL,
  target TEXT, detail TEXT, prev_hash TEXT NOT NULL, hash TEXT NOT NULL
);
