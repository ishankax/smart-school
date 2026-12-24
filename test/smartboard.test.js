import test from 'node:test';
import assert from 'node:assert/strict';
import { boardScreens, keyAction, move, pickName, nextMark } from '../public/smartboard/logic.js';
import { quizQuestions, tally, sheetItems } from '../public/smartboard/logic.js';

const L = (kind, lang, body, video = '') => ({ kind, lang, body, video });

test('boardScreens orders a full unit and skips what is missing', () => {
  const d = { lessons: [
    L('intro', 'si', 'hello'), L('full', 'si', '# A\na\n\n# B\nb'), L('practical', 'si', 'do'),
    L('activity', 'si', JSON.stringify({ tasks: [{ t: 'tf', q: 'x', a: true }] })), L('intro', 'en', 'other language'),
  ] };
  const types = boardScreens(d, 'si', [{ id: 'lab1' }], true).map((x) => x.type);
  assert.deepEqual(types, ['title', 'intro', 'video', 'step', 'step', 'activity', 'practical', 'labs', 'end']);
  assert.deepEqual(boardScreens({ lessons: [] }, 'ta').map((x) => x.type), ['title', 'end']);
});

test('keys and moves stay inside the lesson', () => {
  assert.equal(keyAction('PageDown'), 'next');
  assert.equal(keyAction('.'), 'blank');
  assert.equal(keyAction('x'), null);
  assert.equal(move(0, 5, 'prev'), 0);
  assert.equal(move(4, 5, 'next'), 4);
  assert.equal(move(2, 5, 'last'), 4);
  assert.equal(move(2, 5, 'blank'), 2);
});

test('pickName names everyone once before repeating', () => {
  const names = ['A', 'B', 'C'];
  let used = [];
  const seen = new Set();
  for (let i = 0; i < 3; i++) { let n; [n, used] = pickName(names, used); seen.add(n); }
  assert.equal(seen.size, 3);
  const [again, u2] = pickName(names, used, () => 0);
  assert.equal(u2.length, 1);
  assert.ok(names.includes(again));
  assert.deepEqual(pickName([], []), [null, []]);
});

test('roll call taps cycle through the marks', () => {
  assert.equal(nextMark(undefined), 'present');
  assert.equal(nextMark('present'), 'absent');
  assert.equal(nextMark('absent'), 'late');
  assert.equal(nextMark('late'), 'present');
});

test('quizQuestions keeps only one-tap checks and keeps the right answer', () => {
  const screens = [
    { type: 'step', checks: [{ t: 'choose', q: 'A?', opts: ['x', 'y', 'z'], a: 2 }] },
    { type: 'activity', tasks: [{ t: 'tf', q: 'B?', a: false }, { t: 'order', q: 'C', steps: ['1', '2'] }, { t: 'count', q: 'D', n: 1 }] },
    { type: 'title' },
  ];
  const qs = quizQuestions(screens, () => 0.5);
  assert.equal(qs.length, 3);
  assert.equal(qs[0].opts.find(([v]) => v === qs[0].a)[1], 'z');
  assert.deepEqual(qs[1].opts, [[1, '@true'], [0, '@false']]);
  assert.equal(qs[1].a, 0);
  assert.deepEqual(qs[2].opts.map(([v]) => v).sort(), [1, 2, 3]);
  assert.equal(qs[2].a, 1);
});

test('tally counts each pupil once and ignores unknown values', () => {
  const r = tally(new Map([[1, 0], [2, 2], [3, 2], [4, 9]]), [[0, 'x'], [2, 'z']], 2);
  assert.deepEqual([...r.counts], [[0, 1], [2, 2]]);
  assert.equal(r.total, 4);
  assert.equal(r.right, 2);
});

test('sheetItems shuffles but keeps a true answer key for every kind', () => {
  const rand = () => 0;
  const tasks = [
    { t: 'choose', q: 'A', opts: ['x', 'y', 'z'], a: 0 },
    { t: 'tf', q: 'B', a: false },
    { t: 'count', q: 'C', n: 4 },
    { t: 'order', q: 'D', steps: ['one', 'two', 'three'] },
    { t: 'match', q: 'E', pairs: [['cat', 'meow'], ['dog', 'woof']] },
    { t: 'sort', q: 'F', groups: ['big', 'small'], items: [['elephant', 0], ['ant', 1]] },
    { t: 'unknown', q: 'G' },
  ];
  const s = sheetItems(tasks, rand);
  assert.equal(s.length, 6);
  const choose = s[0];
  assert.equal(choose.opts[choose.key.charCodeAt(0) - 65], 'x');
  assert.equal(s[1].key, false);
  assert.equal(s[2].key, '4');
  const order = s[3];
  assert.deepEqual(order.key.split(', ').map((n, i) => [Number(n), order.steps[i]]).sort().map((p) => p[1]), ['one', 'two', 'three']);
  const match = s[4];
  match.key.split(', ').forEach((p) => {
    const [l, r] = p.split('-');
    assert.equal(tasks[4].pairs.find((x) => x[0] === match.left[l - 1])[1], match.right[r.charCodeAt(0) - 65]);
  });
  const sort = s[5];
  sort.key.split(', ').forEach((p) => {
    const [i, g] = p.split('-');
    assert.equal(tasks[5].groups[tasks[5].items.find((x) => x[0] === sort.items[i - 1])[1]], g);
  });
});
