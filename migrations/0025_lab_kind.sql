-- Lesson kind 'lab' (13 Dec 2026): a unit-specific lab pack, JSON checked by lms_core::activity::valid_lab
-- (docs/2026-12-13-primary-labs-round3-design.md). SQLite cannot change a CHECK, so the table is rebuilt.
PRAGMA defer_foreign_keys = true;
CREATE TABLE unit_lessons_new (
  unit_id TEXT NOT NULL REFERENCES units(id),
  kind TEXT NOT NULL CHECK (kind IN ('intro','full','practical','activity','lab')),
  lang TEXT NOT NULL CHECK (lang IN ('si','en','ta')),
  video TEXT,
  body TEXT,
  review TEXT NOT NULL DEFAULT 'draft' CHECK (review IN ('draft','approved')),
  source TEXT NOT NULL DEFAULT 'person' CHECK (source IN ('person','ai')),
  updated_by INTEGER REFERENCES users(id),
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (unit_id, kind, lang)
);
INSERT INTO unit_lessons_new SELECT unit_id, kind, lang, video, body, review, source, updated_by, updated_at FROM unit_lessons;
DROP TABLE unit_lessons;
ALTER TABLE unit_lessons_new RENAME TO unit_lessons;
