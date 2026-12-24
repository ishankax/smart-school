-- B7: one adult password-reset code per user (PBKDF2 hash with its own salt, like secrets).
CREATE TABLE IF NOT EXISTS reset_codes (
  user_id INTEGER PRIMARY KEY REFERENCES users(id),
  code_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  channel TEXT NOT NULL CHECK (channel IN ('email','sms')),
  tries INTEGER NOT NULL DEFAULT 0,
  expires_at INTEGER NOT NULL
);
