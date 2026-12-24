import { test } from 'node:test';
import assert from 'node:assert/strict';
import { letters, spellTiles, traceScore, traced } from '../public/explore/spell.js';

test('sinhala words split into whole letters with their vowel signs', () => {
  assert.deepEqual(letters('අලියා'), ['අ', 'ලි', 'යා']);
  assert.deepEqual(letters('Cat'), ['c', 'a', 't']);
});

test('tamil words split into whole letters', () => {
  assert.deepEqual(letters('யானை'), ['யா', 'னை']);
});

test('tiles hold every letter of the word plus decoys from other words', () => {
  const t = spellTiles('අලියා', ['පූසා', 'බල්ලා'], 2);
  assert.equal(t.length, 5);
  for (const l of ['අ', 'ලි', 'යා']) assert.ok(t.includes(l));
  assert.ok(t.every((x) => ['අ', 'ලි', 'යා', 'පූ', 'සා', 'බ', 'ල්', 'ලා'].includes(x)));
});

test('decoys never repeat a letter of the word', () => {
  for (let i = 0; i < 20; i++) {
    const t = spellTiles('cat', ['cow', 'dog'], 2);
    assert.equal(t.filter((x) => x === 'c').length, 1);
  }
});

// 1 x 10 strip: the letter is cells 2-7, the allowed zone 1-8.
const strip = (on) => Uint8Array.from({ length: 10 }, (_, i) => (on(i) ? 1 : 0));
const mask = strip((i) => i >= 2 && i <= 7), zone = strip((i) => i >= 1 && i <= 8);

test('tracing over the letter passes', () => {
  const s = traceScore(mask, zone, strip((i) => i >= 1 && i <= 7));
  assert.equal(s.cover, 1);
  assert.equal(s.outside, 0);
  assert.ok(traced(s));
});

test('scribbling outside the letter or tracing too little fails', () => {
  assert.ok(!traced(traceScore(mask, zone, strip((i) => i === 0 || i === 9 || i === 3))));
  assert.ok(!traced(traceScore(mask, zone, strip((i) => i === 2 || i === 3))));
  assert.ok(!traced(traceScore(mask, zone, strip(() => false))));
});
