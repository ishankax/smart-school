-- A user's own avatar (animal photo key) and colour theme; NULL means the default (initials, org theme).
ALTER TABLE users ADD COLUMN avatar TEXT;
ALTER TABLE users ADD COLUMN theme TEXT;
