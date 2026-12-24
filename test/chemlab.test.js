import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { titrationPH, endpointVolume, neutralHeat, ind, tint, GASES, TESTS, testResult, REACTIVITY, parseAnswer, KEYS, pickConc }
  from '../public/labs/chemlab/logic.js';
const near = (a, b, e) => assert.ok(Math.abs(a - b) <= e, `${a} != ${b}`);
test('strong acid titration: 25.0 cm3 of 0.100 HCl with 0.100 NaOH', () => {
  const pH = (vb) => titrationPH({ ca: 0.1, va: 25, cb: 0.1, vb });
  near(pH(0), 1.0, 0.01); near(pH(12.5), 1.48, 0.01); assert.equal(pH(25), 7); near(pH(26), 11.29, 0.01);
  for (let v = 0; v < 50; v += 0.05) assert.ok(pH(v + 0.05) >= pH(v), `pH falls at ${v}`);
});
test('weak (ethanoic) acid titration', () => {
  const pH = (vb) => titrationPH({ weak: true, ca: 0.1, va: 25, cb: 0.1, vb });
  near(pH(0), 2.87, 0.02); near(pH(12.5), 4.74, 0.02); near(pH(25), 8.72, 0.02);
  for (let v = 0; v < 50; v += 0.05) assert.ok(pH(v + 0.05) >= pH(v) - 1e-9, `pH falls at ${v}`);
});
test('end point, heat of neutralisation and unknown concentrations', () => {
  assert.equal(endpointVolume(0.096, 25, 0.1), 24.0);
  near(neutralHeat(0.001, 20), 0.68, 0.005);
  for (const r of [0, 0.5, 0.9999]) { const c = pickConc(() => r); assert.ok(c >= 0.08 && c <= 0.12); const steps = (c - 0.08) / 0.004; near(steps, Math.round(steps), 1e-6); }
});
test('indicator colours at edge values', () => {
  assert.equal(ind('methylorange', 3.0), 'red'); assert.equal(ind('methylorange', 4.0), 'orange'); assert.equal(ind('methylorange', 5), 'yellow');
  assert.equal(ind('phenol', 8.0), 'clear'); assert.equal(ind('phenol', 9), 'pink');
  assert.equal(ind('hibiscus', 3), 'red'); assert.equal(ind('hibiscus', 7), 'purple'); assert.equal(ind('hibiscus', 9), 'green');
  assert.equal(ind('litmus', 2), 'red'); assert.equal(ind('litmus', 12), 'blue'); assert.equal(ind('universal', 7), 'green');
  // Phenolphthalein is faint pink one drop past the strong acid end point, deep pink well past it.
  assert.equal(tint('phenol', titrationPH({ ca: 0.1, va: 25, cb: 0.1, vb: 25.05 })), 'faint');
  assert.equal(tint('phenol', titrationPH({ ca: 0.1, va: 25, cb: 0.1, vb: 27 })), 'pink');
});
test('every gas has exactly one positive test; reactivity order', () => {
  for (const { gas } of GASES) assert.equal(TESTS.filter((x) => testResult(gas, x) === 'positive').length, 1, gas);
  assert.deepEqual(REACTIVITY.map(([m]) => m), ['magnesium', 'zinc', 'iron', 'copper']);
  for (let i = 1; i < REACTIVITY.length; i++) assert.ok(REACTIVITY[i - 1][2] > REACTIVITY[i][2]);
});
test('typed answers', () => {
  assert.equal(parseAnswer('0.096'), 0.096); assert.equal(parseAnswer(' .1 '), 0.1);
  assert.equal(parseAnswer('abc'), null); assert.equal(parseAnswer(''), null); assert.equal(parseAnswer('0,096'), null);
});
test('every chemlab key is in en, si and ta, and the lab uses no other', () => {
  for (const l of ['en', 'si', 'ta']) {
    const s = JSON.parse(readFileSync(new URL(`../public/i18n/${l}.json`, import.meta.url)));
    assert.deepEqual(KEYS.filter((k) => !String(s[k] ?? '').trim()), [], l);
  }
  const dir = new URL('../public/labs/chemlab/', import.meta.url);
  const src = [readFileSync(new URL('../public/labs/chemlab.js', import.meta.url), 'utf8'),
    ...readdirSync(dir).filter((f) => f.endsWith('.js')).map((f) => readFileSync(new URL(f, dir), 'utf8'))].join('\n');
  const used = [...src.matchAll(/\bk\(\s*'([\w.]+)'/g)].map((m) => `lab.chemlab.${m[1]}`);
  assert.ok(used.length > 50);
  assert.deepEqual(used.filter((k) => !KEYS.includes(k)), []);
});
test('LABS links chemlab to real unit keys', async () => {
  const { LABS } = await import('../public/labs/index.js');
  const lab = LABS.find((l) => l.id === 'chemlab');
  assert.ok(lab && lab.subject === 'chemistry');
  assert.equal(new Set(lab.units).size, lab.units.length);
  assert.ok(lab.units.length > 5 && lab.units.every((u) => /^g\d+-[a-z-]+-[0-9a-z-]+-u\d+$/.test(u)));
});
