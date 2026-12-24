-- Reading progress: one row per student per book page they opened. Lessons are worked out from unit page
-- ranges at read time, so fixing a range later re-scores past reading.
CREATE TABLE page_reads (
  user_id INTEGER NOT NULL REFERENCES users(id),
  doc_id TEXT NOT NULL,
  page INTEGER NOT NULL,
  first_at INTEGER NOT NULL,
  last_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, doc_id, page)
);
CREATE INDEX page_reads_recent ON page_reads (user_id, last_at);
