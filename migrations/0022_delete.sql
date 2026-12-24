-- B8: deleted accounts stay as an anonymised row so school records (attendance, marks, comments) keep their owner.
ALTER TABLE users ADD COLUMN deleted_at INTEGER;
