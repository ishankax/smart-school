-- Classes inside a school or tuition org, their students, the attendance register, the term plan and the
-- teacher's record book. Days are 'YYYY-MM-DD' in Sri Lanka time.
CREATE TABLE classes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  org_id INTEGER NOT NULL REFERENCES orgs(id),
  grade INTEGER NOT NULL CHECK (grade BETWEEN 1 AND 5),
  name TEXT NOT NULL,
  lang TEXT NOT NULL CHECK (lang IN ('si','en','ta')),
  teacher_id INTEGER NOT NULL REFERENCES users(id),
  created_at INTEGER NOT NULL
);
CREATE INDEX classes_teacher ON classes (teacher_id);
CREATE INDEX classes_org ON classes (org_id);

CREATE TABLE class_students (
  class_id INTEGER NOT NULL REFERENCES classes(id),
  user_id INTEGER NOT NULL REFERENCES users(id),
  added_by INTEGER NOT NULL,
  added_at INTEGER NOT NULL,
  PRIMARY KEY (class_id, user_id)
);
CREATE INDEX class_students_user ON class_students (user_id);

CREATE TABLE attendance (
  class_id INTEGER NOT NULL REFERENCES classes(id),
  user_id INTEGER NOT NULL REFERENCES users(id),
  day TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('present','absent','late')),
  marked_by INTEGER NOT NULL,
  marked_at INTEGER NOT NULL,
  PRIMARY KEY (class_id, user_id, day)
);
CREATE INDEX attendance_user ON attendance (user_id, day);

CREATE TABLE class_terms (
  class_id INTEGER NOT NULL REFERENCES classes(id),
  term INTEGER NOT NULL CHECK (term BETWEEN 1 AND 3),
  start_day TEXT NOT NULL,
  end_day TEXT NOT NULL,
  PRIMARY KEY (class_id, term)
);

CREATE TABLE class_closures (
  class_id INTEGER NOT NULL REFERENCES classes(id),
  day TEXT NOT NULL,
  reason TEXT,
  PRIMARY KEY (class_id, day)
);

-- Teacher overrides of the generated plan only.
CREATE TABLE class_plan (
  class_id INTEGER NOT NULL REFERENCES classes(id),
  unit_id TEXT NOT NULL,
  day TEXT NOT NULL,
  PRIMARY KEY (class_id, unit_id)
);

CREATE TABLE record_entries (
  class_id INTEGER NOT NULL REFERENCES classes(id),
  day TEXT NOT NULL,
  unit_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('done','partly','not')),
  note TEXT,
  updated_by INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (class_id, day, unit_id)
);
