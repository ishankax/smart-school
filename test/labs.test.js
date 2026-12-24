import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fractionsEqual, makeChange, DENOMS, circuitClosed, ITEMS, plantDay, OBJECTS } from '../public/labs/logic.js';

test('fraction equality', () => {
  assert.ok(fractionsEqual(1, 2, 4, 8));
  assert.ok(fractionsEqual(3, 4, 6, 8));
  assert.ok(!fractionsEqual(1, 3, 2, 5));
});

test('making change uses the fewest notes and coins and adds up', () => {
  assert.deepEqual(makeChange(0), []);
  assert.deepEqual(makeChange(187), [[100, 1], [50, 1], [20, 1], [10, 1], [5, 1], [2, 1]]);
  for (let n = 0; n <= 2500; n += 7) assert.equal(makeChange(n).reduce((s, [d, c]) => s + d * c, 0), n);
  assert.ok(makeChange(1999).every(([d]) => DENOMS.includes(d)));
});

test('circuit lights only on a closed loop', () => {
  assert.ok(circuitClosed([1, 1, 1, 1], true));
  assert.ok(!circuitClosed([1, 1, 0, 1], true));
  assert.ok(!circuitClosed([1, 1, 1, 1], false));
  const by = Object.fromEntries(ITEMS.map((i) => [i.id, i]));
  assert.ok(circuitClosed([1, 1, 1, 1], true, by.coin));
  assert.ok(!circuitClosed([1, 1, 1, 1], true, by.ruler));
});

test('plant grows with all needs and wilts without', () => {
  assert.equal(plantDay(50, { light: true, water: true, air: true }), 65);
  assert.equal(plantDay(50, { light: true, water: false, air: true }), 40);
  assert.equal(plantDay(50, { light: false, water: false, air: true }), 30);
  assert.equal(plantDay(95, { light: true, water: true, air: true }), 100);
  assert.equal(plantDay(5, { light: false, water: false, air: false }), 0);
});

test('compare objects have distinct lengths and weights', () => {
  assert.equal(new Set(OBJECTS.map((o) => o.cm)).size, OBJECTS.length);
  assert.equal(new Set(OBJECTS.map((o) => o.g)).size, OBJECTS.length);
});

test('batch 1 physics', async () => {
  const L = await import('../public/labs/logic.js');
  const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} != ${b}`);
  assert.deepEqual(L.motion(10, 5, 0.5), { friction: 10, net: 0, a: 0 }); // push smaller than friction: stays
  near(L.motion(40, 5, 0.3).a, (40 - 0.3 * 5 * 9.8) / 5);
  near(L.period(0.993), 2, 0.01);
  near(L.period(1, 1.6), 2 * Math.PI / Math.sqrt(1.6));
  assert.equal(L.wavelength(20, 5), 4);
  near(L.lensImage(20, 10).v, 20); near(L.lensImage(20, 10).m, -1);
  assert.ok(L.lensImage(5, 10).v < 0 && L.lensImage(5, 10).m > 1);
  assert.equal(L.lensImage(10, 10).v, Infinity);
  assert.equal(L.resistance(4, 4, false), 8); assert.equal(L.resistance(4, 4, true), 2);
  near(L.floats(0.92, 1), 0.92); assert.equal(L.floats(0.92, 0.8), null); assert.equal(L.floats(1, 1), null);
  assert.equal(L.turning(10, 2, 5, 4), 0); assert.ok(L.turning(10, 2, 5, 3) < 0);
  assert.deepEqual(L.heatWater(0), { state: 'ice', t: -20, done: 0 });
  assert.equal(L.heatWater(42).t, 0);
  assert.equal(L.heatWater(42 + 334).state, 'melting');
  near(L.heatWater(42 + 334 + 210).t, 50); assert.equal(L.heatWater(42 + 334 + 420 + 100).state, 'boiling');
  near(L.heatWater(42 + 334 + 420 + 2260 + 20).t, 110);
});

test('batch 2 chemistry and biology', async () => {
  const L = await import('../public/labs/logic.js');
  assert.equal(L.ELEMENTS.length, 20); assert.equal(L.ELEMENTS[5].sym, 'C');
  assert.deepEqual(L.shells(1), [1]); assert.deepEqual(L.shells(11), [2, 8, 1]); assert.deepEqual(L.shells(20), [2, 8, 8, 2]); assert.deepEqual(L.shells(0), []);
  assert.deepEqual(L.place(17), { period: 3, group: 7 }); assert.deepEqual(L.place(2), { period: 1, group: 8 }); assert.deepEqual(L.place(19), { period: 4, group: 1 });
  assert.equal(L.indicator('litmus', 2), 'red'); assert.equal(L.indicator('litmus', 12), 'blue'); assert.equal(L.indicator('phenol', 9), 'pink');
  assert.equal(L.indicator('universal', 7), 'green');
  assert.ok(Math.abs(L.pressure(300, 2.494) - 1000.1) < 1);
  assert.equal(L.rateRel(20, 1), 1); assert.ok(Math.abs(L.rateRel(30, 1) - 1.98) < 0.1); assert.ok(Math.abs(L.rateRel(20, 2) - 2) < 1e-9);
  const last = (k) => L.DIVISION[k][L.DIVISION[k].length - 1];
  assert.deepEqual(last('mitosis').slice(1), [2, 4]); assert.deepEqual(last('meiosis').slice(1), [4, 2]);
  assert.deepEqual(L.cross('Aa', 'Aa'), { AA: 1, Aa: 2, aa: 1 }); assert.deepEqual(L.cross('AA', 'aa'), { AA: 0, Aa: 4, aa: 0 });
});

test('batch 3 maths', async () => {
  const L = await import('../public/labs/logic.js');
  assert.deepEqual(L.quadRoots(1, -2, -3), [-1, 3]); assert.deepEqual(L.quadRoots(1, 0, 1), []); assert.deepEqual(L.quadRoots(1, -4, 4), [2]);
  assert.deepEqual(L.quadRoots(0, 2, -4), [2]);
  assert.equal(L.twoDice(7), 6 / 36); assert.equal(L.twoDice(2), 1 / 36); assert.equal(L.twoDice(13), 0);
  let total = 0; for (let s = 2; s <= 12; s++) total += L.twoDice(s); assert.ok(Math.abs(total - 1) < 1e-12);
  const d = L.describe([2, 4, 4, 4, 5, 5, 7, 9]);
  assert.equal(d.mean, 5); assert.equal(d.median, 4.5); assert.deepEqual(d.mode, [4]); assert.equal(d.range, 7); assert.equal(d.sd, 2);
  assert.deepEqual(L.describe([1, 2, 3]).mode, []);
  const v = L.addVectors([5, 0], [5, 120]); assert.ok(Math.abs(v.mag - 5) < 1e-9); assert.ok(Math.abs(v.angle - 60) < 1e-9);
  assert.ok(Math.abs(L.riemann((x) => x * x, 0, 3, 3000) - 9) < 0.01);
  assert.deepEqual(L.multiples(6), [6, 12, 18]);
});

test('batch 4 ict, motion, economics', async () => {
  const L = await import('../public/labs/logic.js');
  assert.equal(L.GATES.XOR(1, 1), 0); assert.equal(L.GATES.NAND(1, 1), 0); assert.equal(L.GATES.NOR(0, 0), 1); assert.equal(L.GATES.NOT(0), 1);
  assert.equal(L.toBase(13, 2), '1101'); assert.equal(L.toBase(255, 16), 'FF'); assert.equal(L.toBase(8, 8), '10');
  const s = { x: 0, y: 0, dir: 0 };
  assert.deepEqual(L.runRobot('FFRF', s, []), { x: 2, y: 1, dir: 3, crashed: false });
  assert.equal(L.runRobot('FFF', s, [[2, 0]]).crashed, true); assert.equal(L.runRobot('LF', s, []).crashed, true);
  const p = L.projectile(10, 45); assert.ok(Math.abs(p.range - 100 / 9.8) < 1e-9); assert.ok(Math.abs(p.H - p.range / 4) < 1e-9);
  const e = L.orbit(5.97e24, 6.37e6 + 400e3); assert.ok(Math.abs(e.v - 7670) < 30); assert.ok(Math.abs(e.T / 60 - 92.5) < 1);
  assert.ok(Math.abs(L.wireField(10, 0.02) - 1e-4) < 1e-12);
  assert.deepEqual(L.equilibrium(100, 2, 10, 1), { P: 30, Q: 40 });
});

test('primary lab logic', async () => {
  const L = await import('../public/labs/logic.js');
  assert.deepEqual(L.placeValue(305), [3, 0, 5]);
  assert.deepEqual(L.bonds(3), [[0, 3], [1, 2], [2, 1], [3, 0]]);
  assert.deepEqual(L.factorPairs(6), [[1, 6], [2, 3], [3, 2], [6, 1]]);
  assert.equal(L.patternNext(['a', 'b', 'c'], 7), 'b');
  assert.ok(L.symmetric(new Set(['0,0', '3,0', '1,2', '2,2']), 4));
  assert.ok(!L.symmetric(new Set(['0,0', '1,2']), 4));
  assert.equal(L.perimeter(new Set(['0,0'])), 4);
  assert.equal(L.perimeter(new Set(['0,0', '1,0', '0,1', '1,1'])), 8);
  assert.deepEqual([0, 45, 90, 120, 180, 270, 360].map(L.angleName), ['zero', 'acute', 'right', 'obtuse', 'straight', 'reflex', 'full']);
  assert.deepEqual(L.SOLIDS.cube, [6, 12, 8]);
  assert.equal(L.mostOf([1, 4, 2]), 1); assert.equal(L.mostOf([3, 3, 1]), -1); assert.equal(L.mostOf([0, 0]), -1);
  const noon = L.shadow(12), morning = L.shadow(8);
  assert.equal(noon.elev, 90); assert.equal(noon.side, 'under'); assert.ok(noon.len < 0.01);
  assert.equal(morning.side, 'west'); assert.equal(morning.len, 1); assert.ok(L.shadow(7).len > 1); assert.equal(L.shadow(6).len, Infinity);
  assert.equal(L.RAIN.length, 12); assert.deepEqual([1, 3, 6, 10, 12].map(L.season), ['ne', 'im1', 'sw', 'im2', 'ne']);
  assert.ok(L.floats(L.DROP.wood, 1) && !L.floats(L.DROP.stone, 1));
  assert.ok(L.balanced(['rice', 'egg', 'carrot'])); assert.ok(!L.balanced(['rice', 'bread', 'carrot']));
  assert.equal(L.CYCLES.frog[1], 'tadpole'); assert.equal(L.SENSES[L.SENSED.song], 'ears');
});
