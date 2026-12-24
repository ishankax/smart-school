-- Library: source documents and their pages (text for search; page images live in the public bucket).
CREATE TABLE documents (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('textbook','guide','syllabus','reform','circular','notice','past_paper','model_paper')),
  grade INTEGER NOT NULL DEFAULT 0,
  subject TEXT,
  lang TEXT NOT NULL,
  framework TEXT,
  title TEXT NOT NULL,
  pages INTEGER NOT NULL DEFAULT 0,
  src_key TEXT,
  source_url TEXT,
  status TEXT NOT NULL DEFAULT 'ready' CHECK (status IN ('ready','processing','hidden')),
  org_id INTEGER REFERENCES orgs(id),
  uploaded_by INTEGER REFERENCES users(id),
  created_at INTEGER NOT NULL
);
CREATE INDEX documents_browse ON documents (grade, lang, kind);

CREATE TABLE doc_pages (
  doc_id TEXT NOT NULL REFERENCES documents(id),
  n INTEGER NOT NULL,
  text TEXT NOT NULL,
  search TEXT NOT NULL,
  ocr INTEGER NOT NULL DEFAULT 0,
  has_image INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (doc_id, n)
);
