-- Practice questions cut from OCR'd past papers by AI (kiro-cli / agy), shown as drafts until reviewed.
-- options: JSON array for mcq; answer: option index for mcq, else the expected text.
CREATE TABLE questions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  doc_id TEXT NOT NULL REFERENCES documents(id),
  n TEXT NOT NULL DEFAULT '',
  page INTEGER,
  grade INTEGER NOT NULL,
  subject TEXT NOT NULL,
  lang TEXT NOT NULL,
  unit_id TEXT,
  kind TEXT NOT NULL CHECK (kind IN ('mcq','short')),
  stem TEXT NOT NULL,
  options TEXT NOT NULL DEFAULT '[]',
  answer TEXT NOT NULL,
  answer_from TEXT NOT NULL DEFAULT 'ai' CHECK (answer_from IN ('paper','ai')),
  explanation TEXT NOT NULL DEFAULT '',
  needs_picture INTEGER NOT NULL DEFAULT 0,
  review TEXT NOT NULL DEFAULT 'draft' CHECK (review IN ('draft','approved','hidden'))
);
CREATE UNIQUE INDEX questions_key ON questions (doc_id, n, substr(stem, 1, 60));
CREATE INDEX questions_pick ON questions (grade, lang, subject, unit_id);
CREATE TABLE question_attempts (
  user_id INTEGER NOT NULL REFERENCES users(id),
  question_id INTEGER NOT NULL REFERENCES questions(id),
  correct INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX question_attempts_user ON question_attempts (user_id, question_id, created_at);
