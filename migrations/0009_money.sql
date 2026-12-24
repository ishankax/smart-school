-- Phase 2d: paid plans, bank slips and access keys. Everything is free until pay.locked names a feature.
CREATE TABLE products (
  id INTEGER PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_si TEXT NOT NULL,
  name_ta TEXT NOT NULL,
  scope TEXT NOT NULL CHECK (scope IN ('student','family')),
  days INTEGER NOT NULL CHECK (days > 0),
  price_lkr INTEGER NOT NULL CHECK (price_lkr >= 0),
  active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL
);
INSERT INTO products (code, name_en, name_si, name_ta, scope, days, price_lkr, created_at) VALUES
  ('student-term', 'One child, one term', 'එක් දරුවෙක්, එක් වාරයක්', 'ஒரு பிள்ளை, ஒரு தவணை', 'student', 120, 750, unixepoch()),
  ('student-year', 'One child, one year', 'එක් දරුවෙක්, එක් වසරක්', 'ஒரு பிள்ளை, ஒரு வருடம்', 'student', 365, 2000, unixepoch()),
  ('family-year', 'Family, one year (up to 4 children)', 'පවුල, එක් වසරක් (දරුවන් 4 දක්වා)', 'குடும்பம், ஒரு வருடம் (4 பிள்ளைகள் வரை)', 'family', 365, 3500, unixepoch());

CREATE TABLE orders (
  id INTEGER PRIMARY KEY,
  buyer_id INTEGER NOT NULL REFERENCES users(id),
  child_id INTEGER REFERENCES users(id),
  product_id INTEGER NOT NULL REFERENCES products(id),
  method TEXT NOT NULL CHECK (method IN ('slip','key','cash')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  amount_lkr INTEGER NOT NULL,
  slip_key TEXT,
  note TEXT,
  created_at INTEGER NOT NULL,
  decided_by INTEGER REFERENCES users(id),
  decided_at INTEGER
);
CREATE INDEX orders_status ON orders (status, created_at);
CREATE INDEX orders_buyer ON orders (buyer_id);

CREATE TABLE entitlements (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  product_id INTEGER NOT NULL REFERENCES products(id),
  order_id INTEGER NOT NULL REFERENCES orders(id),
  starts_at INTEGER NOT NULL,
  ends_at INTEGER NOT NULL
);
CREATE INDEX entitlements_user ON entitlements (user_id, ends_at);

CREATE TABLE access_keys (
  code_hash TEXT PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id),
  batch TEXT NOT NULL,
  created_by INTEGER NOT NULL REFERENCES users(id),
  created_at INTEGER NOT NULL,
  used_by INTEGER REFERENCES users(id),
  used_at INTEGER
);
