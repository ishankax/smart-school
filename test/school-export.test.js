import { test } from 'node:test';
import assert from 'node:assert/strict';
import { schoolsFile } from '../public/school-export.js';
import { readSchools, readXlsx } from '../public/school-import.js';

const si = 'පරීක්ෂණ විද්\u200dයාලය';
const list = [
  { id: 2, nameEn: 'A & B <College> "x"', nameSi: si, funding: 'government', members: 3, pending: 0 },
  { id: 30, nameEn: '=1+1', nameSi: null, funding: 'private', members: 0, pending: 1 },
];

test('an exported file can be imported again unchanged', async () => {
  const file = await schoolsFile(list);
  const back = await readSchools(file);
  assert.deepEqual(back.schools.map((x) => [x.nameEn, x.nameSi, x.funding]), [['A & B <College> "x"', si, 'government'], ['=1+1', '', 'private']]);
  assert.deepEqual([back.twins, back.bad], [[], []]);
  const rows = await readXlsx(await file.arrayBuffer());
  assert.deepEqual([...rows[1].cells], ['2', 'A & B <College> "x"', si, 'Government', '3', '0']);
});

test('10,000 schools stay under the 5 MB the import takes', async () => {
  const many = Array.from({ length: 10000 }, (_, i) => ({ ...list[0], id: i + 2, nameEn: `School ${i}`, nameSi: `${si} ${i}` }));
  const file = await schoolsFile(many);
  assert.ok(file.size < 5e6, `${file.size}`);
  assert.equal((await readSchools(file)).schools.length, 10000);
});
