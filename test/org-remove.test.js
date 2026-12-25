// The rule in admin.rs that decides whether a school can be removed, run on the real schema.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const root = new URL('../', import.meta.url);
const read = (f) => readFileSync(new URL(f, root), 'utf8');

test('only an unused school can be removed', () => {
  const rule = read('api/worker/src/admin.rs').match(/const ORG_UNUSED: &str = "([^"]+)"/)[1].replace(/\\\n\s*/g, '');
  const db = new DatabaseSync(':memory:');
  for (const f of readdirSync(new URL('migrations/', root)).sort()) db.exec(`BEGIN;${read(`migrations/${f}`)};COMMIT;`);
  db.exec(`INSERT INTO users (id, name, secret_hash, salt, secret_kind, created_at) VALUES (1, 'A', 'x', 'x', 'password', 0);
    INSERT INTO orgs (id, type, parent_id, name_en, created_at) VALUES (10, 'school', 1, 'Empty', 0), (11, 'school', 1, 'People', 0),
      (12, 'school', 1, 'Classes', 0), (13, 'school', 1, 'Documents', 0), (14, 'zone', 1, 'Zone', 0), (15, 'school', 14, 'In zone', 0);
    INSERT INTO memberships (user_id, org_id, role, created_at) VALUES (1, 11, 'teacher', 0);`);
  const fill = (table, row) => { // the needed columns only, whatever else the table requires
    for (const c of db.prepare(`PRAGMA table_info(${table})`).all()) if (c.notnull && c.dflt_value === null && !(c.name in row) && !(c.pk && c.type === 'INTEGER')) row[c.name] = c.type === 'INTEGER' ? 1 : 'textbook';
    db.prepare(`INSERT INTO ${table} (${Object.keys(row)}) VALUES (${Object.keys(row).map(() => '?')})`).run(...Object.values(row));
  };
  fill('classes', { org_id: 12, lang: 'en' });
  fill('documents', { org_id: 13, lang: 'en' });
  const unused = db.prepare(`SELECT id FROM orgs WHERE id = ?1 AND ${rule}`);
  assert.deepEqual([10, 11, 12, 13, 14, 15].filter((id) => unused.get(id)), [10, 15]);
});
