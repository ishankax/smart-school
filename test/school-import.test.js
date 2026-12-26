import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { readSchools, parseCsv, toSchools } from '../public/school-import.js';

const root = new URL('../', import.meta.url);
const file = (f) => new Blob([readFileSync(new URL(f, root))]);
const si = 'පරීක්ෂණ විද්\u200dයාලය';

test('an Excel file: title rows, special characters, repeats and problems', async () => {
  const r = await readSchools(file('test/fixtures/schools.xlsx'));
  assert.deepEqual(r.schools, [
    { n: 4, nameEn: 'Sample & Sons <Vidyalaya>', nameSi: si, funding: 'government' },
    { n: 5, nameEn: 'Second School', nameSi: '', funding: 'private' },
    { n: 8, nameEn: 'Third School', nameSi: '', funding: 'government' },
    { n: 12, nameEn: '2026', nameSi: '', funding: 'private' },
  ]);
  assert.deepEqual(r.twins.map((x) => x.n), [6]);
  assert.deepEqual(r.bad.map((x) => [x.n, x.why]), [[7, 'name'], [9, 'letters'], [10, 'funding'], [13, 'long']]);
});

test('the empty template is readable and says it has no schools', async () => {
  await assert.rejects(readSchools(file('public/school-import.xlsx')), { message: 'import.empty' });
});

test('CSV: byte mark, quotes, semicolons, Windows line ends', async () => {
  const r = await readSchools(new Blob([`\ufeffName in Sinhala;Name in English;Funding\r\n${si};"A; ""B"" School";Private\r\n;C\r\n`]));
  assert.deepEqual(r.schools.map((x) => [x.n, x.nameEn, x.nameSi, x.funding]), [[2, 'A; "B" School', si, 'private'], [3, 'C', '', 'government']]);
  assert.deepEqual(parseCsv('a,b\n"x\ny",2\nz,3').map((x) => x.n), [1, 2, 4]);
});

test('files that cannot be used are refused with a reason', async () => {
  const why = (bytes) => readSchools(new Blob([bytes])).then(() => 'ok', (e) => e.message);
  assert.equal(await why(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0])), 'import.unreadable');
  assert.equal(await why(new Uint8Array([0x50, 0x4b, 3, 4, 0, 0])), 'import.unreadable');
  assert.equal(await why(new Uint8Array([0x4e, 0x61, 0xff, 0x41])), 'import.unreadable');
  assert.equal(await why('Town,District\nGalle,South'), 'import.noName');
  assert.throws(() => toSchools([]), { message: 'import.noName' });
});

test('the server adds only names no school has, and never the same list twice', () => {
  const rs = readFileSync(new URL('api/worker/src/admin.rs', root), 'utf8');
  const flat = (s) => s.replace(/\\\n\s*/g, '');
  const from = flat(rs.match(/const IMPORT_NEW: &str = "([^"]+)"/)[1]);
  const insert = flat(rs.match(/"(INSERT INTO orgs \(type, parent_id, name_en, name_si, funding[^"]+)"/)[1]).replace('{IMPORT_NEW}', from);
  const db = new DatabaseSync(':memory:');
  for (const f of readdirSync(new URL('migrations/', root)).sort()) db.exec(`BEGIN;${readFileSync(new URL(`migrations/${f}`, root), 'utf8')};COMMIT;`);
  const add = (...names) => db.prepare(insert).all(JSON.stringify(names.map((nameEn) => ({ nameEn, nameSi: '', funding: 'private' }))), 1, 0).length;
  assert.equal(add('Zeta', 'Alpha', 'ALPHA'), 2);
  assert.equal(add('zeta', 'Alpha', 'Smart School', "O'Brien \"x\""), 2); // the platform's own name is not a school
  assert.deepEqual(db.prepare("SELECT name_en, name_si, funding, parent_id FROM orgs WHERE type = 'school' ORDER BY id LIMIT 1").get().name_si, null);
});
