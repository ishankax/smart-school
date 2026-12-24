-- Narrated lesson videos on R2 (files.lms.eudora.lk/videos/<unit_id>/), one per unit, in the unit's language with
-- subtitles in all three. The nightly upload adds or re-drafts a row; a reviewer approves it before pupils see it.
CREATE TABLE unit_videos (
  unit_id TEXT PRIMARY KEY REFERENCES units(id),
  lang TEXT NOT NULL CHECK (lang IN ('si','en','ta')),
  review TEXT NOT NULL DEFAULT 'draft' CHECK (review IN ('draft','approved')),
  updated_by INTEGER,
  updated_at INTEGER NOT NULL
);
