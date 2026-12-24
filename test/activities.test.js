import test from 'node:test';
import assert from 'node:assert/strict';
import { taskOk, parseTasks, check, shuffle, picOf, splitSteps, lessonScreens, matchRights, parseNum } from '../public/activities/logic.js';

const T = {
  choose: { t: 'choose', q: 'Fruit?', opts: ['Mango', 'Stone'], a: 0 },
  tf: { t: 'tf', q: 'Fish swim.', a: true },
  sort: { t: 'sort', q: 'Living?', groups: ['Living', 'Not'], items: [['pic:elephant', 0], ['Stone', 1]] },
  match: { t: 'match', q: 'Match', pairs: [['2+3', '5'], ['4+4', '8']] },
  order: { t: 'order', q: 'Grow', steps: ['Seed', 'Sprout', 'Plant'] },
  count: { t: 'count', q: 'How many?', pic: 'elephant', n: 5 },
};

test('good tasks pass, bad ones are skipped', () => {
  for (const x of Object.values(T)) assert.ok(taskOk(x), x.t);
  assert.equal(taskOk({ ...T.choose, a: 2 }), false);
  assert.equal(taskOk({ ...T.sort, items: [['a', 0], ['b', 5]] }), false);
  assert.equal(taskOk({ ...T.count, n: 0 }), false);
  assert.equal(taskOk({ t: 'draw', q: 'x' }), false);
  assert.equal(taskOk({ ...T.tf, q: '' }), false);
  assert.deepEqual(parseTasks(JSON.stringify({ tasks: [T.tf, { t: 'choose', q: 'x', opts: [], a: 0 }] })), [T.tf]);
  assert.deepEqual(parseTasks('not json'), []);
  assert.deepEqual(parseTasks(null), []);
});

test('check right and wrong answers', () => {
  assert.ok(check(T.choose, 0)); assert.ok(!check(T.choose, 1));
  assert.ok(check(T.tf, true)); assert.ok(!check(T.tf, false));
  assert.ok(check(T.sort, [0, 1])); assert.ok(!check(T.sort, [1, 1])); assert.ok(!check(T.sort, [0]));
  assert.ok(check(T.match, [0, 1])); assert.ok(!check(T.match, [1, 0]));
  assert.ok(check(T.order, [0, 1, 2])); assert.ok(!check(T.order, [0, 2, 1]));
  assert.ok(check(T.count, 5)); assert.ok(check(T.count, '5')); assert.ok(!check(T.count, 4));
});

test('shuffle keeps items and never returns the same order', () => {
  const a = [1, 2, 3];
  const b = shuffle(a, () => 0.999);
  assert.deepEqual([...b].sort(), a);
  assert.notDeepEqual(b, a);
  assert.deepEqual(shuffle([7]), [7]);
});

test('pictures resolve or fall back to text', () => {
  const pics = [{ k: 'elephant', img: 'pics/animals/elephant.jpg' }];
  assert.equal(picOf('pic:elephant', pics).k, 'elephant');
  assert.equal(picOf('elephant', pics).k, 'elephant');
  assert.equal(picOf('pic:dragon', pics), null);
  assert.equal(picOf('Stone', null), null);
});

test('lesson steps split at headings', () => {
  assert.deepEqual(splitSteps('# A\ntext\n\nmore\n\n# B\n\nb'), [['# A\ntext', 'more'], ['# B', 'b']]);
  assert.deepEqual(splitSteps('just text\n\nand more'), [['just text', 'and more']]);
  assert.deepEqual(splitSteps(''), []);
});

test('lessonScreens puts named checks after their step and the rest in the activity', () => {
  const steps = [['a'], ['b'], ['c']];
  const s = lessonScreens(steps, [{ t: 'tf', after: 2 }, { t: 'tf', after: 9 }, { t: 'tf' }]);
  assert.equal(s.length, 4);
  assert.deepEqual(s.map((x) => (x.checks || []).length), [0, 1, 0, 0]);
  assert.equal(s[3].activity.length, 2);
});

test('lessonScreens without named checks puts one after every second step and keeps the last for the activity', () => {
  const s = lessonScreens([['a'], ['b'], ['c'], ['d']], [{ t: 'tf' }, { t: 'tf' }, { t: 'tf' }]);
  assert.deepEqual(s.map((x) => (x.checks || []).length), [0, 1, 0, 1, 0]);
  assert.equal(s[4].activity.length, 1);
  assert.equal(lessonScreens([], []).length, 0);
});

test('match: a right side used twice is one button, right for both pairs', () => {
  const r = matchRights([['2 + 3', '5'], ['3 + 3', '6'], ['1 + 4', '5']]);
  assert.deepEqual(r.texts, ['5', '6']);
  assert.deepEqual(r.want, [0, 1, 0]);
});
// num and fill: the same cases as lms_core::activity::tests::num_and_fill_rules.
const NUM = { t: 'num', q: '7 x 8 = ?', a: 56 };
const NUM2 = { t: 'num', q: 'Length?', a: 2.5, tol: 0.1, unit: 'cm' };
const FILL = { t: 'fill', q: 'Fill the gap', text: 'Plants make food by ___.', opts: ['photosynthesis', 'digestion'], a: 0 };
test('num and fill: good tasks pass, bad ones are skipped', () => {
  for (const x of [NUM, NUM2, FILL]) assert.ok(taskOk(x), x.q);
  for (const x of [{ ...NUM, a: '5' }, { t: 'num', q: 'x' }, { ...NUM, tol: -1 }, { ...NUM, unit: 'abcdefghijklm' },
    { ...FILL, text: 'No gap here.' }, { ...FILL, text: '___ and ___' }, { ...FILL, opts: ['a'] }, { ...FILL, a: 2 }]) {
    assert.equal(taskOk(x), false, JSON.stringify(x));
  }
  assert.deepEqual(parseTasks(JSON.stringify({ tasks: [NUM, FILL, { ...NUM, a: '5' }] })), [NUM, FILL]);
});
test('num and fill: check answers', () => {
  assert.ok(check(NUM, 56)); assert.ok(!check(NUM, 55));
  assert.ok(check(NUM, '56')); assert.ok(check(NUM, ' 56 ')); assert.ok(!check(NUM, 'abc'));
  assert.ok(check(NUM2, 2.5)); assert.ok(check(NUM2, 2.58)); assert.ok(check(NUM2, 2.6)); assert.ok(check(NUM2, '2.4'));
  assert.ok(!check(NUM2, 2.7)); assert.ok(!check(NUM2, 2.35));
  assert.ok(check(FILL, 0)); assert.ok(!check(FILL, 1));
});
test('parseNum reads typed numbers and refuses the rest', () => {
  const cases = [['3.5', 3.5], ['\u22124', -4], ['-4', -4], ['1,000', 1000], [' 12 ', 12], ['.5', 0.5], ['5.', 5], ['+2', 2],
    ['3,5', null], ['', null], ['1e3', null], ['abc', null], ['-', null], ['1,00', null]];
  for (const [s, n] of cases) assert.equal(parseNum(s), n, JSON.stringify(s));
});
