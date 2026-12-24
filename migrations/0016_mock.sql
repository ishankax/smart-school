-- Mock exams: a whole past paper or a mixed paper per subject, timed, marked at the end. Each answer is also kept in
-- question_attempts (so practice "missed" rounds and flashcards include mock mistakes).
CREATE TABLE mock_results (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  kind TEXT NOT NULL CHECK (kind IN ('paper','mixed')),
  ref TEXT NOT NULL,
  title TEXT NOT NULL,
  grade INTEGER NOT NULL,
  lang TEXT NOT NULL,
  score INTEGER NOT NULL,
  total INTEGER NOT NULL,
  seconds INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX mock_results_user ON mock_results (user_id, created_at);
