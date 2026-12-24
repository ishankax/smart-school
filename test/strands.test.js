// Knowledge tree strands: each unit's English title puts it on one branch of its subject.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { strandOf, STRANDS } from '../public/explore/strands.js';

test('maths titles from different grades meet on the same branch', () => {
  assert.equal(strandOf('mathematics', 'Addition, sums up to 6'), 'add');
  assert.equal(strandOf('mathematics', 'Adding two numbers'), 'add');
  assert.equal(strandOf('mathematics', 'Solving addition problems'), 'add');
  assert.equal(strandOf('mathematics', 'Subtraction with objects, up to 9'), 'sub');
  assert.equal(strandOf('mathematics', 'Measuring weight 1'), 'mass');
  assert.equal(strandOf('mathematics', 'Comparing the mass of objects'), 'mass');
  assert.equal(strandOf('mathematics', 'Transactions using coins'), 'money');
  assert.equal(strandOf('mathematics', 'Recognising the days of the week'), 'time');
  assert.equal(strandOf('mathematics', 'Place value 2'), 'number');
});

test('revision lessons and unknown titles stay off the tree', () => {
  assert.equal(strandOf('mathematics', 'First term revision'), null);
  assert.equal(strandOf('mathematics', ''), null);
  assert.equal(strandOf('buddhism', 'Anything'), null);
});

test('environment titles map to their themes', () => {
  assert.equal(strandOf('environment', 'Animals that come to the garden'), 'animals');
  assert.equal(strandOf('environment', 'Plants and trees'), 'plants');
  assert.equal(strandOf('environment', 'Playing with water'), 'water');
  assert.equal(strandOf('environment', 'The sky we see'), 'sky');
});

test('every branch has a label in three languages', () => {
  for (const [subject, list] of Object.entries(STRANDS)) {
    for (const s of list) assert.ok(s.si && s.en && s.ta, `${subject}/${s.key}`);
  }
});
