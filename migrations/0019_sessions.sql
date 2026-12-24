-- Native app sessions (backend-changes B3): a name and client for the "signed-in devices" list, and when each was last used.
ALTER TABLE sessions ADD COLUMN device_name TEXT;
ALTER TABLE sessions ADD COLUMN client TEXT;
ALTER TABLE sessions ADD COLUMN last_seen_at INTEGER;
