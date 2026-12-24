-- Curriculum: one syllabus per grade, subject, language and framework year; units in order; guide pages per unit.
CREATE TABLE syllabi (
  id TEXT PRIMARY KEY,
  grade INTEGER NOT NULL,
  subject TEXT NOT NULL,
  lang TEXT NOT NULL,
  framework TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('current','legacy','upcoming')),
  guide_doc_id TEXT,
  textbook_doc_ids TEXT NOT NULL DEFAULT '[]'
);
CREATE INDEX syllabi_grade ON syllabi (grade, lang, framework);

CREATE TABLE units (
  id TEXT PRIMARY KEY,
  syllabus_id TEXT NOT NULL REFERENCES syllabi(id),
  term INTEGER NOT NULL,
  ord INTEGER NOT NULL,
  title TEXT NOT NULL,
  title_en TEXT,
  periods INTEGER,
  review TEXT NOT NULL DEFAULT 'draft' CHECK (review IN ('draft','approved'))
);
CREATE INDEX units_syllabus ON units (syllabus_id, ord);

CREATE TABLE unit_pages (
  unit_id TEXT NOT NULL REFERENCES units(id),
  doc_id TEXT NOT NULL,
  from_n INTEGER NOT NULL,
  to_n INTEGER NOT NULL,
  PRIMARY KEY (unit_id, doc_id)
);
