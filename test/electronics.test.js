import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { solve, seriesR, parallelR, ohm, goalMet, slopeR, meters, sourceInfo, EXPERIMENTS, KEYS } from '../public/labs/electronics/logic.js';
const near = (a, b, e = 1e-3) => assert.ok(Math.abs(a - b) < e, `${a} != ${b}`);
const P = (kind, a, b, more = {}) => ({ kind, a, b, ...more });
// A loop: source on (0,1)-(0,2) with + at (0,1), then the given parts in order back to (0,2).
const loop = (src, ...rest) => {
  const nodes = ['0,1', '0,0', '1,0', '2,0', '2,1', '2,2', '1,2', '0,2'];
  return [P(src, '0,1', '0,2'), ...rest.map((k, i) => (typeof k === 'string' ? P(k, nodes[i], nodes[i + 1]) : { ...k, a: k.a ?? nodes[i], b: k.b ?? nodes[i + 1] }))];
};
const find = (parts, kind, n = 0) => parts.map((p, k) => (p.kind === kind ? k : -1)).filter((k) => k >= 0)[n];
test('one cell and one bulb: I = 1.5 / 6.1 A and the bulb is lit', () => {
  const parts = loop('cell', 'wire', 'wire', 'wire', 'wire', 'bulb', 'wire', 'wire');
  const r = solve(parts), b = find(parts, 'bulb');
  near(Math.abs(r.current[b]), 1.5 / 6.16, 2e-3);
  assert.ok(r.lit[b] > 0.95); assert.equal(r.shorted, false); assert.equal(r.ok, true);
});
test('an open switch stops the current', () => {
  const parts = loop('cell', 'wire', { kind: 'switch', on: false }, 'wire', 'wire', 'bulb', 'wire', 'wire');
  const r = solve(parts);
  assert.ok(r.current.every((i) => Math.abs(i) < 1e-6)); assert.ok(r.lit[find(parts, 'bulb')] < 1e-9);
  parts[2].on = true;
  assert.ok(solve(parts).lit[find(parts, 'bulb')] > 0.95);
});
test('two bulbs in series halve the current; in parallel the cell gives nearly twice as much', () => {
  const one = solve(loop('cell', 'wire', 'wire', 'wire', 'wire', 'bulb', 'wire', 'wire')).current[0];
  const series = loop('cell', 'wire', 'wire', 'wire', 'bulb', 'bulb', 'wire', 'wire'), rs = solve(series);
  near(rs.current[0] / one, 6.1 / 12.1, 0.01);
  assert.ok(rs.lit[find(series, 'bulb')] < 0.3);
  const par = [...loop('cell', 'wire', 'wire', 'wire', 'wire', 'bulb', 'wire', 'wire'),
    P('wire', '2,0', '3,0'), P('bulb', '3,0', '3,1'), P('wire', '3,1', '3,2'), P('wire', '2,2', '3,2')];
  const rp = solve(par);
  near(rp.current[0] / one, 2 * 6.1 / 3.1 / 2, 0.02);
  assert.ok(rp.lit[find(par, 'bulb', 0)] > 0.9 && rp.lit[find(par, 'bulb', 1)] > 0.9);
});
test('an ammeter in series reads the loop current; a voltmeter across a resistor reads its voltage', () => {
  const base = loop('battery', 'wire', 'ammeter', 'wire', 'wire', { kind: 'resistor', r: 10 }, 'wire', 'wire');
  const r0 = solve(base), am = find(base, 'ammeter');
  const parts = [...base, P('wire', '2,1', '3,1'), P('voltmeter', '3,1', '3,2'), P('wire', '2,2', '3,2')], r = solve(parts);
  const loopR = 10 + 0.3 + 0.01 * 5 + 0.01; // resistor, battery, five wires, ammeter
  near(r.current[am], 4.5 / loopR, 1e-3);
  near(r.voltage[find(parts, 'voltmeter')], (4.5 * 10) / loopR, 0.01);
  near(r.current[am], r0.current[am], 1e-5);
  const m = meters(parts, r);
  assert.deepEqual(m.map((x) => [x.kind, x.n]), [['ammeter', 1], ['voltmeter', 1]]);
  near(sourceInfo(parts, r).R, loopR - 0.3, 0.01);
});
test('a wire straight across the cell is a short circuit', () => {
  const r = solve([P('cell', '0,1', '0,2'), P('wire', '0,1', '0,2')]);
  assert.equal(r.shorted, true);
  assert.equal(solve(loop('cell', 'wire', 'wire', 'wire', 'wire', 'wire', 'wire', 'wire')).shorted, true);
});
test('LEDs conduct one way only and burn without a resistor', () => {
  const fwd = loop('battery', 'wire', { kind: 'resistor', r: 100 }, 'wire', 'wire', 'led', 'wire', 'wire'), rf = solve(fwd), k = find(fwd, 'led');
  near(rf.current[k], 2.5 / 110.37, 2e-4);
  assert.equal(rf.ledBurnt[k], false); assert.ok(rf.lit[k] > 0.9); assert.equal(sourceInfo(fwd, rf).R, null);
  const rev = loop('battery', 'wire', { kind: 'resistor', r: 100 }, 'wire', 'wire', { kind: 'led', a: '2,2', b: '2,1' }, 'wire', 'wire'), rr = solve(rev);
  assert.ok(Math.abs(rr.current[k]) < 1e-6); assert.equal(rr.lit[k], 0);
  const raw = loop('battery', 'wire', 'wire', 'wire', 'wire', 'led', 'wire', 'wire'), rb = solve(raw);
  assert.equal(rb.ledBurnt[k], true); assert.equal(rb.lit[k], 0);
  assert.equal(solve(loop('cell', 'wire', 'wire', 'wire', 'wire', 'led', 'wire', 'wire')).lit[k], 0); // 1.5 V is below 2 V
});
test('a floating part elsewhere does not break the solve', () => {
  const parts = [...loop('cell', 'wire', 'wire', 'wire', 'wire', 'bulb', 'wire', 'wire'), P('resistor', '4,0', '4,1', { r: 5 }), P('bulb', '3,3', '4,3')];
  const r = solve(parts);
  assert.ok(r.current.every(Number.isFinite) && Object.values(r.nodeV).every(Number.isFinite));
  assert.ok(r.lit[find(parts, 'bulb')] > 0.95); assert.ok(Math.abs(r.current[find(parts, 'resistor')]) < 1e-9);
  assert.deepEqual(solve([]).current, []);
});
test('series, parallel and Ohm helpers', () => {
  assert.equal(seriesR(2, 5), 7); assert.equal(parallelR(10, 10), 5);
  assert.deepEqual(ohm({ V: 6, R: 3 }), { V: 6, I: 2, R: 3 }); assert.deepEqual(ohm({ I: 2, R: 3 }), { V: 6, I: 2, R: 3 });
  assert.deepEqual(ohm({ V: 6, I: 2 }), { V: 6, I: 2, R: 3 });
  near(slopeR([{ V: 1, I: 0.1 }, { V: 2, I: 0.2 }]), 10);
});
test('every guided experiment starts unmet and can be met', () => {
  const by = Object.fromEntries(EXPERIMENTS.map((e) => [e.id, e.parts.map((p) => ({ ...p }))]));
  const met = (id, parts, st) => goalMet(id, solve(parts), parts, st);
  for (const e of EXPERIMENTS) assert.equal(met(e.id, e.parts.map((p) => ({ ...p })), {}), false, e.id);
  const light = [...by.light, P('wire', '1,2', '2,2'), P('wire', '0,2', '1,2')];
  assert.equal(met('light', light), false); light[find(light, 'switch')].on = true; assert.equal(met('light', light), true);
  const sw = by.switch, s = find(sw, 'switch');
  sw[s].on = true; assert.equal(met('switch', sw, { litOnce: false }), false);
  assert.equal(goalMet('light', solve(sw), sw), true); // litOnce gets set from this check in the lab
  sw[s].on = false; assert.equal(met('switch', sw, { litOnce: true }), true);
  const ser = by.series.map((p) => (p.a === '2,0' && p.b === '2,1' ? { ...p, kind: 'wire' } : p));
  ser.push(P('wire', '2,0', '3,0'), P('bulb', '3,0', '3,1'), P('wire', '3,1', '3,2'), P('wire', '2,2', '3,2'));
  assert.equal(met('series', ser), true);
  assert.equal(met('series', ser.map((p) => (p.kind === 'cell' ? { ...p, kind: 'battery' } : p))), false);
  const row = (V, r = 10) => ({ V, I: V / r, r });
  assert.equal(met('ohm', by.ohm, { rows: [row(1.5), row(3), row(4.5)] }), true);
  assert.equal(met('ohm', by.ohm, { rows: [row(1.5), row(3)] }), false);
  assert.equal(met('ohm', by.ohm, { rows: [row(4.5), row(4.5), row(4.5)] }), false);
  assert.equal(met('ohm', by.ohm, { rows: [row(1.5), row(3), { V: 4.5, I: 0.3, r: 10 }] }), false);
  const led = by.led, l = find(led, 'led');
  led[l] = { ...led[l], a: '2,1', b: '2,2' };
  assert.equal(met('led', led), false); // turned round but no resistor: burnt
  led[find(led, 'wire', 4)] = P('resistor', '1,0', '2,0', { r: 100 });
  assert.equal(led.filter((p) => p.kind === 'resistor').length, 1); assert.equal(met('led', led), true);
  const sh = by.short.map((p) => (p.a === '2,1' && p.b === '2,2' ? { ...p, kind: 'bulb' } : p));
  assert.equal(met('short', sh), true);
  assert.equal(met('free', []), false);
});
test('every lab.electronics key exists and is non-empty in en, si and ta', () => {
  assert.ok(KEYS.length > 50 && new Set(KEYS).size === KEYS.length);
  for (const l of ['en', 'si', 'ta']) {
    const d = JSON.parse(readFileSync(new URL(`../public/i18n/${l}.json`, import.meta.url)));
    assert.deepEqual(KEYS.filter((k) => !String(d[k] ?? '').trim()), [], l);
  }
});
test('the electronics lab is registered with unique, well-formed unit keys', async () => {
  const { LABS } = await import('../public/labs/index.js');
  const lab = LABS.find((l) => l.id === 'electronics');
  assert.ok(lab, 'electronics is in LABS');
  assert.ok(lab.units.length > 0 && new Set(lab.units).size === lab.units.length);
  for (const k of lab.units) assert.match(k, /^g\d+-[a-z-]+-[0-9a-z-]+-u\d+$/);
  assert.deepEqual([...new Set(lab.units.map((k) => Number(k.match(/^g(\d+)/)[1])))].sort((a, b) => a - b), lab.grades);
});
