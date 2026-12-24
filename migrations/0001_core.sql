-- Smart School core: orgs, people, roles, family links, sessions, settings, logs.
-- Times are Unix seconds.

CREATE TABLE orgs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL CHECK (type IN ('platform','province','zone','school','tuition')),
  parent_id INTEGER REFERENCES orgs(id),
  name_en TEXT NOT NULL,
  name_si TEXT,
  name_ta TEXT,
  funding TEXT NOT NULL DEFAULT 'private' CHECK (funding IN ('government','private')),
  status TEXT NOT NULL DEFAULT 'active',
  created_by INTEGER,
  created_at INTEGER NOT NULL
);
INSERT INTO orgs (id, type, parent_id, name_en, name_si, name_ta, funding, status, created_by, created_at)
VALUES (1, 'platform', NULL, 'Smart School', 'ස්මාර්ට් පාසල', NULL, 'private', 'active', NULL, unixepoch());

CREATE TABLE users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  username TEXT UNIQUE COLLATE NOCASE,
  email TEXT UNIQUE,
  phone TEXT UNIQUE,
  email_verified_at INTEGER,
  phone_verified_at INTEGER,
  secret_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  secret_kind TEXT NOT NULL CHECK (secret_kind IN ('password','pin')),
  lang TEXT NOT NULL DEFAULT 'si' CHECK (lang IN ('si','en','ta')),
  grade INTEGER CHECK (grade BETWEEN 1 AND 13),
  birth_year INTEGER,
  link_code TEXT UNIQUE,
  created_by INTEGER REFERENCES users(id),
  failed INTEGER NOT NULL DEFAULT 0,
  locked_until INTEGER NOT NULL DEFAULT 0,
  disabled INTEGER NOT NULL DEFAULT 0,
  is_platform_admin INTEGER NOT NULL DEFAULT 0,
  last_seen INTEGER,
  created_at INTEGER NOT NULL
);

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  device_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX sessions_device ON sessions (device_id);

CREATE TABLE memberships (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  org_id INTEGER NOT NULL REFERENCES orgs(id),
  role TEXT NOT NULL CHECK (role IN ('student','parent','teacher','school_admin','principal','zonal_officer','reviewer','platform_admin')),
  scope TEXT NOT NULL DEFAULT 'own',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','active')),
  granted_by INTEGER,
  created_at INTEGER NOT NULL,
  UNIQUE (user_id, org_id, role)
);
CREATE INDEX memberships_org_role ON memberships (org_id, role);
CREATE INDEX memberships_user ON memberships (user_id);

CREATE TABLE family_links (
  parent_id INTEGER NOT NULL REFERENCES users(id),
  child_id INTEGER NOT NULL REFERENCES users(id),
  relation TEXT,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (parent_id, child_id)
);
CREATE INDEX family_links_child ON family_links (child_id);

CREATE TABLE settings (
  org_id INTEGER NOT NULL REFERENCES orgs(id),
  key TEXT NOT NULL,
  value TEXT NOT NULL,
  updated_by INTEGER,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (org_id, key)
);

CREATE TABLE audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_id INTEGER,
  action TEXT NOT NULL,
  target TEXT,
  detail TEXT,
  at INTEGER NOT NULL
);

CREATE TABLE error_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at INTEGER NOT NULL,
  route TEXT,
  message TEXT
);

CREATE TABLE rate_limits (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  window_start INTEGER NOT NULL
);
