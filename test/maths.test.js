import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mathsQuestion, choices } from '../public/explore/maths.js';

const solve = (q) => Function(`return ${q.replace('×', '*').replace('÷', '/').replace('−', '-')}`)();

test('every grade gives whole, non-negative answers that match the sum', () => {
  for (let g = 1; g <= 5; g++) for (let i = 0; i < 500; i++) {
    const { q, a } = mathsQuestion(g);
    assert.ok(Number.isInteger(a) && a >= 0, `${q} = ${a}`);
    assert.equal(solve(q), a, q);
  }
});

test('grade 1 stays within ten and only adds', () => {
  for (let i = 0; i < 300; i++) { const { q, a } = mathsQuestion(1); assert.ok(a <= 10 && q.includes('+'), q); }
});

test('choices: four different numbers, the right one included, none negative', () => {
  for (const r of [0, 1, 3, 10, 99, 1000]) for (let i = 0; i < 100; i++) {
    const c = choices(r);
    assert.equal(c.length, 4); assert.equal(new Set(c).size, 4); assert.ok(c.includes(r)); assert.ok(c.every((v) => v >= 0));
  }
});
