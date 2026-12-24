// Picture quiz: one right answer and distinct wrong choices drawn from the same set.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { quizRound } from '../public/explore/pictures.js';

const items = ['a', 'b', 'c', 'd', 'e'].map((k) => ({ k }));
const seq = (...xs) => { let i = 0; return () => xs[i++ % xs.length]; };

test('a round has three different choices and includes the answer', () => {
  for (let s = 0; s < 50; s++) {
    const r = quizRound(items, Math.random);
    assert.equal(r.choices.length, 3);
    assert.equal(new Set(r.choices.map((x) => x.k)).size, 3);
    assert.ok(r.choices.includes(r.answer));
  }
});

test('the previous answer is not asked again straight away', () => {
  const r = quizRound(items, seq(0, 0.1, 0.5, 0.9), items[0]);
  assert.notEqual(r.answer.k, 'a');
});

test('a set of two gives two choices', () => {
  const r = quizRound(items.slice(0, 2), Math.random);
  assert.equal(r.choices.length, 2);
});
