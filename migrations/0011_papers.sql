-- Past and model papers (from pastpapers.wiki, OCR'd on our own servers). Each paper is a library document
-- (kind past_paper or model_paper, pages and text in doc_pages); this table adds what the exam pages need.
CREATE TABLE papers (
  doc_id TEXT PRIMARY KEY REFERENCES documents(id),
  grade INTEGER NOT NULL,
  subject TEXT NOT NULL,
  year INTEGER,
  term INTEGER,
  kind TEXT NOT NULL CHECK (kind IN ('term','model','scholarship','scheme')),
  source TEXT NOT NULL DEFAULT '',
  scheme_id TEXT,
  with_answers INTEGER NOT NULL DEFAULT 0,
  minutes INTEGER
);
CREATE INDEX papers_browse ON papers (grade, subject, year);
-- One row per paper a pupil sat: time taken and the mark they gave themselves after checking the answers.
CREATE TABLE paper_attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  doc_id TEXT NOT NULL REFERENCES documents(id),
  seconds INTEGER NOT NULL,
  mark INTEGER CHECK (mark BETWEEN 0 AND 100),
  created_at INTEGER NOT NULL
);
CREATE INDEX paper_attempts_user ON paper_attempts (user_id, created_at);
