import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { calloutSpots, labTaskOk, parseLab, spotRight, buildJoin, traceScore, traceOk, LAB_TYPES } from '../public/activities/logic.js';
import { FIGURES } from '../public/activities/figures.js';

const LAB = {
  title: 'Parts of a plant', intro: 'Look and try.', tasks: [
    { t: 'label', q: 'Name the parts', fig: 'plant', parts: [['root', 'Root'], ['leaf', 'Leaf']] },
    { t: 'trace', q: 'Trace', glyphs: ['අ', 'ආ'] },
    { t: 'build', q: 'Make the word', pieces: ['අ', 'ම්', 'මා'], extra: ['ක'] },
    { t: 'record', q: 'Count at home', fields: ['Chairs', 'Doors'], max: 30 },
    { t: 'spot', q: 'Tap the living things', items: [['Cat', true], ['Stone', false], ['Tree', true], ['Cup', false]] },
    { t: 'tf', q: 'Roots drink water.', a: true }],
};

test('figure parts match api/core/src/figures.json (the Rust validator list)', () => {
  const rust = JSON.parse(readFileSync(new URL('../api/core/src/figures.json', import.meta.url)));
  assert.deepEqual(Object.keys(FIGURES).sort(), Object.keys(rust).sort());
  for (const [k, f] of Object.entries(FIGURES)) {
    assert.deepEqual(Object.keys(f.parts).sort(), [...rust[k]].sort(), k);
    for (const [x, y] of Object.values(f.parts)) assert.ok(x >= 0 && x <= 200 && y >= 0 && y <= 200, k);
  }
});

test('lab tasks: the same cases as lms_core::activity tests', () => {
  assert.equal(LAB.tasks.every(labTaskOk), true);
  assert.equal(parseLab(JSON.stringify(LAB)).tasks.length, 6);
  const bad = [
    { t: 'label', q: 'x', fig: 'robot', parts: [['a', 'A'], ['b', 'B']] },
    { t: 'label', q: 'x', fig: 'plant', parts: [['root', 'A'], ['wing', 'B']] },
    { t: 'label', q: 'x', fig: 'plant', parts: [['root', 'A'], ['root', 'B']] },
    { t: 'build', q: 'x', pieces: ['a', 'b'], extra: ['a'] },
    { t: 'spot', q: 'x', items: [['a', true], ['b', true], ['c', true], ['d', true]] },
    { t: 'record', q: 'x', fields: ['a'], max: 500 },
    { t: 'trace', q: 'x', glyphs: ['abcdefgh'] },
  ];
  bad.forEach((x) => assert.equal(labTaskOk(x), false, JSON.stringify(x)));
  assert.equal(parseLab('{"tasks":[]}'), null);
  assert.equal(parseLab('not json'), null);
});

test('spot, build and trace checks', () => {
  const items = [['a', true], ['b', false], ['c', true]];
  assert.equal(spotRight(items, new Set([0, 2])), true);
  assert.equal(spotRight(items, new Set([0])), false);
  assert.equal(spotRight(items, new Set([0, 1, 2])), false);
  assert.equal(buildJoin({ pieces: ['අ', 'ම්', 'මා'] }), 'අම්මා');
  assert.equal(buildJoin({ pieces: ['I', 'go to', 'school'] }), 'I go to school');
  assert.equal(buildJoin({ pieces: ['3', '4'], sep: '' }), '34');
  // 4 pixels (RGBA): letter on pixels 0-1, tolerance band 0-2, ink on 0-1 -> full cover, no stray ink.
  const px = (...on) => Uint8ClampedArray.from([0, 1, 2, 3].flatMap((i) => [0, 0, 0, on.includes(i) ? 255 : 0]));
  assert.deepEqual(traceScore(px(0, 1), px(0, 1, 2), px(0, 1)), { cover: 1, stray: 0 });
  assert.equal(traceOk(traceScore(px(0, 1), px(0, 1, 2), px(3))), false);
  assert.equal(traceOk(traceScore(px(0, 1), px(0, 1, 2), px())), false);
});

test('lab packs accept num and fill tasks next to a hands-on task', () => {
  const num = { t: 'num', q: 'How many leaves?', a: 4 };
  const num2 = { t: 'num', q: 'Height?', a: 2.5, tol: 0.1, unit: 'cm' };
  const fill = { t: 'fill', q: 'Fill the gap', text: 'Roots take in ___.', opts: ['water', 'light'], a: 0 };
  for (const x of [num, num2, fill]) assert.ok(labTaskOk(x), x.q);
  assert.equal(labTaskOk({ ...num, a: '4' }), false);
  assert.equal(labTaskOk({ ...fill, text: '___ and ___' }), false);
  const pack = parseLab(JSON.stringify({ title: 'Plant lab', tasks: [LAB.tasks[0], num, num2, fill] }));
  assert.deepEqual(pack.tasks, [LAB.tasks[0], num, num2, fill]);
});
test('every lab pack file is valid and uses a hands-on type', () => {
  const dir = new URL('../data/labpacks/', import.meta.url);
  if (!existsSync(dir)) return;
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.json'))) {
    const packs = JSON.parse(readFileSync(new URL(f, dir)));
    for (const [unit, p] of Object.entries(packs)) {
      const good = parseLab(JSON.stringify(p));
      assert.ok(good && good.tasks.length === p.tasks.length, `${f} ${unit}: a task is not valid`);
      assert.ok(p.tasks.some((x) => LAB_TYPES.includes(x.t)), `${f} ${unit}: no hands-on task`);
      assert.ok(!/\u2014/.test(JSON.stringify(p)), `${f} ${unit}: em dash`);
      const pics = new Set(JSON.parse(readFileSync(new URL('../public/explore/pictures.json', import.meta.url))).flatMap((g) => g.items.map((x) => x.k)));
      for (const k of JSON.stringify(p).match(/pic:[a-z-]+/g) || []) assert.ok(pics.has(k.slice(4)), `${f} ${unit}: unknown picture ${k}`);
      for (const x of p.tasks.filter((x) => x.pic)) assert.ok(pics.has(x.pic), `${f} ${unit}: unknown picture ${x.pic}`);
      assert.match(unit, /^g([1-9]|1[0-3])-[a-z-]+-(si|ta|en)-([0-9-]+|current)-u\d+$/, `${f}: bad unit id ${unit}`);
    }
  }
});

test('hands.css exists (hands.js links it)', () => {
  assert.ok(existsSync(new URL('../public/activities/hands.css', import.meta.url)));
});

test('Grades 6-13 drawings exist and keep at most 9 anchors on each side of x = 100', () => {
  const keys = ['plantcell', 'animalcell', 'heart', 'eye', 'ear', 'digestive', 'lungs', 'flowersection', 'atom', 'circuit',
    'microscope', 'apparatus', 'provinces', 'continents', 'computer', 'geometry'];
  for (const k of keys) assert.ok(FIGURES[k], `missing figure ${k}`);
  for (const [k, f] of Object.entries(FIGURES)) {
    const left = Object.values(f.parts).filter(([x]) => x < 100).length;
    assert.ok(left <= 9 && Object.keys(f.parts).length - left <= 9, `${k}: more than 9 anchors on one side`);
  }
});
test('label numbers never overlap and stay inside the drawing', () => {
  for (const [k, f] of Object.entries(FIGURES)) {
    const spots = calloutSpots(Object.values(f.parts));
    for (const [i, a] of spots.entries()) {
      assert.ok(a[1] >= 10 && a[1] <= 190, k);
      for (const b of spots.slice(i + 1)) assert.ok(a[0] !== b[0] || Math.abs(a[1] - b[1]) >= 22 - 1e-9, `${k} overlap`);
    }
  }
});
