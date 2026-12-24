import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as B from '../public/labs/biolab/logic.js';
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} != ${b}`);
const load = (l) => JSON.parse(readFileSync(new URL(`../public/i18n/${l}.json`, import.meta.url)));

test('magnification, field of view and size estimate', () => {
  assert.equal(B.totalMag(40), 400);
  assert.deepEqual(B.OBJECTIVES.map(B.totalMag), [40, 100, 400]);
  near(B.fov(40), 4.5); near(B.fov(100), 1.8); near(B.fov(400), 0.45);
  near(B.estimate(1.8, 7), 0.257, 0.001);
});
test('blur is 0 at best focus, grows with distance and stops at 8', () => {
  assert.equal(B.blur(12, 5, 12.5), 0);
  const a = B.blur(12, 6, 12.5), b = B.blur(12, 9, 12.5), c = B.blur(14, 0, 12.5);
  assert.ok(a > 0 && b > a && c > b, `${a} ${b} ${c}`);
  assert.equal(B.blur(0, 0, 12.5), 8);
  assert.ok(B.sharp(B.blur(12, 5, 12.5)) && !B.sharp(B.blur(12, 7, 12.5)));
  // Parfocal: each slide's best focus at every objective sits inside one whole coarse step, so after focusing at
  // low power the fine knob alone can reach it at 40x.
  for (const s of Object.keys(B.SLIDES)) {
    const bests = B.OBJECTIVES.map((o) => B.bestFocus(s, o));
    assert.equal(new Set(bests.map(Math.floor)).size, 1, s);
    assert.ok(bests[1] !== bests[2], s);
  }
});
test('coarse focus is not allowed at 40x', () => {
  assert.equal(B.coarseAllowed(40), false);
  assert.equal(B.coarseAllowed(4), true);
  assert.equal(B.coarseAllowed(10), true);
});
test('brightness follows light and diaphragm', () => {
  assert.equal(B.brightness(0), 0);
  assert.equal(B.brightness(100, 1), 1);
  assert.ok(B.brightness(100, 0) < B.brightness(100, 1));
});
test('every slide has 3 to 8 unique parts and a preparation list', () => {
  for (const [id, s] of Object.entries(B.SLIDES)) {
    assert.ok(s.parts.length >= 3 && s.parts.length <= 8, id);
    assert.equal(new Set(s.parts).size, s.parts.length, id);
    assert.ok(B.PREP[id]?.length >= 1, id);
    assert.ok(s.size > 0, id);
  }
  assert.deepEqual(B.PREP.onion, ['peel', 'water', 'iodine', 'cover', 'blot']);
  assert.ok(B.prepNext('cheek', 0, 'scrape') && !B.prepNext('cheek', 0, 'blue'));
});
test('food tests give the right colours', () => {
  assert.equal(B.foodResult('glucose', 'benedict', false), 'blue');
  assert.equal(B.foodResult('glucose', 'benedict', true), 'brickred');
  assert.equal(B.foodResult('sucrose', 'benedict', true), 'blue');
  assert.equal(B.foodResult('starch', 'iodine'), 'blueblack');
  assert.equal(B.foodResult('rice', 'iodine'), 'blueblack');
  assert.equal(B.foodResult('glucose', 'iodine'), 'yellowbrown');
  assert.equal(B.foodResult('egg', 'biuret'), 'violet');
  assert.equal(B.foodResult('oil', 'sudan'), 'redlayer');
  assert.equal(B.foodResult('egg', 'sudan'), 'nolayer');
  assert.equal(B.foodResult('milk', 'benedict', true), 'orange');
  assert.equal(B.foodResult('banana', 'benedict', true), 'orange');
  assert.equal(B.foodResult('milk', 'biuret'), 'violet');
  assert.equal(B.foodResult('milk', 'sudan'), 'redlayer');
  for (const f of Object.keys(B.FOODS)) for (const x of Object.keys(B.TESTS)) for (const h of [false, true]) {
    assert.ok(B.foodResult(f, x, h) in B.COLOURS, `${f} ${x} ${h}`);
  }
});
test('results table rows', () => {
  const table = {};
  for (const n of B.NUTRIENTS) table[`sucrose.${n}`] = '-';
  assert.deepEqual(B.rowsRight(table), ['sucrose']);
  table['sucrose.sugar'] = '+';
  assert.deepEqual(B.rowsRight(table), []);
  assert.equal(B.tableAnswer('dhal', 'protein'), '+');
});
test('seeded random repeats', () => {
  const a = B.seeded(7), b = B.seeded(7);
  const xs = [a(), a(), a()];
  assert.deepEqual(xs, [b(), b(), b()]);
  assert.ok(xs.every((x) => x >= 0 && x < 1));
});
test('every biolab key is in en, si and ta', () => {
  assert.ok(B.KEYS.length > 50);
  for (const l of ['en', 'si', 'ta']) {
    const d = load(l);
    assert.deepEqual(B.KEYS.filter((k) => !String(d[k] ?? '').trim()), [], l);
    assert.deepEqual(Object.keys(d).filter((k) => k.startsWith('lab.biolab.') && !B.KEYS.includes(k)), [], `${l} unused`);
  }
});
test('LABS has biolab with unique unit keys', async () => {
  const { LABS } = await import('../public/labs/index.js');
  const lab = LABS.find((l) => l.id === 'biolab');
  assert.ok(lab);
  assert.equal(lab.subject, 'biology');
  assert.ok(lab.units.length > 0);
  assert.equal(new Set(lab.units).size, lab.units.length);
  for (const k of lab.units) assert.match(k, /^g\d+-[a-z-]+-[0-9a-z-]+-u\d+$/);
});
