-- Phase 3e: class notices and parent-teacher messages (teacher item 9).

CREATE TABLE class_notices (
  id INTEGER PRIMARY KEY,
  class_id INTEGER NOT NULL REFERENCES classes(id),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  day TEXT,
  created_by INTEGER NOT NULL REFERENCES users(id),
  created_at INTEGER NOT NULL
);
CREATE INDEX class_notices_class ON class_notices (class_id, id);

-- One thread per class and child, between the child's parents and whoever manages the class.
-- kind 'meeting' is the teacher's note of a parent meeting; read_at is set when the other side opens the thread.
CREATE TABLE parent_messages (
  id INTEGER PRIMARY KEY,
  class_id INTEGER NOT NULL REFERENCES classes(id),
  child_id INTEGER NOT NULL REFERENCES users(id),
  from_user INTEGER NOT NULL REFERENCES users(id),
  from_teacher INTEGER NOT NULL CHECK (from_teacher IN (0, 1)),
  kind TEXT NOT NULL DEFAULT 'msg' CHECK (kind IN ('msg', 'meeting')),
  body TEXT NOT NULL,
  at INTEGER NOT NULL,
  read_at INTEGER
);
CREATE INDEX parent_messages_thread ON parent_messages (class_id, child_id, id);
