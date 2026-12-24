-- Lessons per unit: an intro and a full lesson in each language; YouTube video id plus a text lesson.
CREATE TABLE unit_lessons (
  unit_id TEXT NOT NULL REFERENCES units(id),
  kind TEXT NOT NULL CHECK (kind IN ('intro','full')),
  lang TEXT NOT NULL CHECK (lang IN ('si','en','ta')),
  video TEXT,
  body TEXT,
  review TEXT NOT NULL DEFAULT 'draft' CHECK (review IN ('draft','approved')),
  source TEXT NOT NULL DEFAULT 'person' CHECK (source IN ('person','ai')),
  updated_by INTEGER REFERENCES users(id),
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (unit_id, kind, lang)
);
