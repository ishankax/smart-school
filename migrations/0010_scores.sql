-- Game rounds: one row per finished round. The scoreboard sums points per pupil for the Sri Lanka week.
CREATE TABLE scores (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  game TEXT NOT NULL,
  points INTEGER NOT NULL CHECK (points >= 0),
  total INTEGER NOT NULL CHECK (total BETWEEN 1 AND 50 AND points <= total),
  created_at INTEGER NOT NULL
);
CREATE INDEX scores_user ON scores (user_id, created_at);
