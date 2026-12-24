-- Adds kind 'national' (O/L and A/L past papers, Grades 6-13 downloads). SQLite cannot change a CHECK, so rebuild.
CREATE TABLE papers_new (
  doc_id TEXT PRIMARY KEY REFERENCES documents(id),
  grade INTEGER NOT NULL,
  subject TEXT NOT NULL,
  year INTEGER,
  term INTEGER,
  kind TEXT NOT NULL CHECK (kind IN ('term','model','scholarship','national','scheme')),
  source TEXT NOT NULL DEFAULT '',
  scheme_id TEXT,
  with_answers INTEGER NOT NULL DEFAULT 0,
  minutes INTEGER
);
INSERT INTO papers_new SELECT doc_id, grade, subject, year, term, kind, source, scheme_id, with_answers, minutes FROM papers;
DROP TABLE papers;
ALTER TABLE papers_new RENAME TO papers;
CREATE INDEX papers_browse ON papers (grade, subject, year);
