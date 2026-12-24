import { test } from 'node:test';
import assert from 'node:assert/strict';
import { xpOf, levelFor } from '../public/explore/xp.js';

test('xp is ten per game point', () => {
  assert.equal(xpOf(0), 0);
  assert.equal(xpOf(7), 70);
  assert.equal(xpOf(null), 0);
});

test('level n starts at 50*n*(n-1) xp', () => {
  assert.deepEqual(levelFor(0), { level: 1, from: 0, to: 100, pct: 0 });
  assert.deepEqual(levelFor(99).level, 1);
  assert.deepEqual(levelFor(100), { level: 2, from: 100, to: 300, pct: 0 });
  assert.equal(levelFor(200).pct, 50);
  assert.equal(levelFor(4500).level, 10);
});
