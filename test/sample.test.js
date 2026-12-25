// sample/curriculum.sql loads on the real schema (twice), and every activity and question in it can be shown.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { parseTasks } from '../public/activities/logic.js';

const root = new URL('../', import.meta.url);
const read = (f) => readFileSync(new URL(f, root), 'utf8');

test('the sample curriculum loads and is usable', () => {
  const db = new DatabaseSync(':memory:');
  // D1 runs each migration file in a transaction.
  for (const f of readdirSync(new URL('migrations/', root)).sort()) db.exec(`BEGIN;${read(`migrations/${f}`)};COMMIT;`);
  for (let i = 0; i < 2; i++) db.exec(read('sample/curriculum.sql'));
  const n = (t) => db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get().n;
  assert.deepEqual(['units', 'unit_lessons', 'questions'].map(n), [3, 9, 6]);
  for (const { body } of db.prepare("SELECT body FROM unit_lessons WHERE kind = 'activity'").all()) {
    assert.equal(parseTasks(body).length, JSON.parse(body).tasks.length);
  }
  for (const q of db.prepare("SELECT options, answer FROM questions WHERE kind = 'mcq'").all()) {
    assert.ok(Number(q.answer) >= 0 && Number(q.answer) < JSON.parse(q.options).length);
  }
});
