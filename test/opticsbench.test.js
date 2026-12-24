import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as O from '../public/labs/opticsbench/logic.js';
const near = (a, b, e = 0.01) => assert.ok(Math.abs(a - b) < e, `${a} != ${b}`);
const see = (u, f, fn = O.mirrorImage) => { const { v, m } = fn(u, f); return { v, m, ...O.describe(v, m) }; };
test('concave mirror images (f = 10)', () => {
  const c = see(20, 10);
  near(c.v, 20); near(c.m, -1);
  assert.deepEqual([c.real, c.upright, c.size], [true, false, 'same']);
  assert.deepEqual([see(30, 10).real, see(30, 10).size], [true, 'smaller']);
  assert.deepEqual([see(15, 10).real, see(15, 10).size], [true, 'larger']);
  const near5 = see(5, 10);
  assert.deepEqual([near5.real, near5.upright, near5.size], [false, true, 'larger']);
  assert.equal(O.mirrorImage(10, 10).v, Infinity);
});
test('convex and plane mirrors', () => {
  const c = O.mirrorImage(20, -10);
  assert.ok(c.v < 0 && c.m > 0 && c.m < 1);
  assert.deepEqual(O.planeMirror(12), { v: -12, m: 1 });
  assert.equal(O.reflect(37), 37);
  assert.equal(O.describe(-12, 1).size, 'same');
});
test('lenses reuse lensImage', () => {
  near(O.lensImage(20, 10).v, 20); near(O.lensImage(20, 10).m, -1);
  assert.ok(O.lensImage(5, 10).v < 0 && O.lensImage(5, 10).m > 1);
  assert.equal(O.lensImage(10, 10).v, Infinity);
  const d = see(20, -10, O.lensImage);
  near(d.v, -6.67); near(d.m, 0.333, 0.001);
  assert.deepEqual([d.real, d.upright, d.size], [false, true, 'smaller']);
});
test('Snell, critical angle and total internal reflection', () => {
  near(O.snell(1, 1.5, 30), 19.47);
  near(O.snell(1.5, 1, 30), 48.59);
  assert.equal(O.snell(1.5, 1, 45), null);
  near(O.critical(1.5, 1), 41.81);
  near(O.critical(1.33, 1), 48.75);
  assert.equal(O.critical(1, 1.5), null);
  assert.deepEqual(O.N, { air: 1, water: 1.33, glass: 1.5, diamond: 2.42 });
});
test('prism dispersion and minimum deviation', () => {
  assert.ok(O.cauchy(400) > O.cauchy(700));
  assert.equal(O.SPECTRUM.length, 7);
  assert.deepEqual(O.SPECTRUM.map((c) => c.nm), [700, 620, 580, 530, 470, 445, 400]);
  near(O.minDeviation(60, 1.5), 37.18);
  near(O.prism(60, 1.5, 48.59).d, O.minDeviation(60, 1.5), 0.05);
  near(O.minDevIncidence(60, 1.5), 48.59);
  const red = O.prism(60, O.cauchy(700), 50), violet = O.prism(60, O.cauchy(400), 50);
  assert.ok(violet.d > red.d);
  assert.equal(O.prism(60, 1.5, 20).e, null); // totally reflected at the second face
});
test('every opticsbench key is in en, si and ta', () => {
  assert.equal(new Set(O.KEYS).size, O.KEYS.length);
  for (const l of ['en', 'si', 'ta']) {
    const j = JSON.parse(readFileSync(new URL(`../public/i18n/${l}.json`, import.meta.url)));
    assert.deepEqual(O.KEYS.filter((k) => !String(j[k] ?? '').trim()), [], l);
  }
  const used = new Set();
  for (const f of ['plane', 'mirrors', 'lenses', 'refraction', 'prism', 'draw']) {
    for (const m of readFileSync(new URL(`../public/labs/opticsbench/${f}.js`, import.meta.url), 'utf8').matchAll(/L\('(\w+)'\)/g)) used.add(`lab.opticsbench.${m[1]}`);
  }
  assert.deepEqual([...used].filter((k) => !O.KEYS.includes(k)), []);
});
test('LABS has opticsbench with unique syllabus unit keys', async () => {
  const { LABS } = await import('../public/labs/index.js');
  const lab = LABS.find((l) => l.id === 'opticsbench');
  assert.ok(lab);
  assert.ok(lab.units.length >= 4);
  assert.equal(new Set(lab.units).size, lab.units.length);
  for (const k of lab.units) assert.match(k, /^g\d+-[a-z-]+-[0-9a-z-]+-u\d+$/);
  assert.equal(LABS.findIndex((l) => l.id === 'opticsbench'), LABS.findIndex((l) => l.id === 'heat') + 1);
});
