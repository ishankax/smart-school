-- Email notifications (docs/2026-12-13-domain-move.md): what was sent, never the message text.
CREATE TABLE IF NOT EXISTS notify_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at INTEGER NOT NULL,
  kind TEXT NOT NULL,
  user_id INTEGER,
  ref TEXT NOT NULL DEFAULT '',
  result TEXT NOT NULL,
  error TEXT
);
CREATE INDEX IF NOT EXISTS notify_log_user ON notify_log (user_id, kind, at);
CREATE INDEX IF NOT EXISTS notify_log_ref ON notify_log (kind, ref);
CREATE INDEX IF NOT EXISTS notify_log_at ON notify_log (at);

-- Choices for the kinds a user may switch off; no row = that kind's default.
CREATE TABLE IF NOT EXISTS notify_prefs (
  user_id INTEGER NOT NULL REFERENCES users(id),
  kind TEXT NOT NULL,
  enabled INTEGER NOT NULL,
  PRIMARY KEY (user_id, kind)
);
