import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const load = (l) => JSON.parse(readFileSync(new URL(`../public/i18n/${l}.json`, import.meta.url)));
const files = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? files(join(d, f)) : [join(d, f)]));

test('every en key has a non-empty si value', () => {
  const en = load('en'), si = load('si');
  const missing = Object.keys(en).filter((k) => !String(si[k] ?? '').trim());
  assert.deepEqual(missing, []);
});

test('every t() key used under public/ exists in en.json', () => {
  const en = load('en');
  const used = new Set();
  for (const f of files('public').filter((f) => f.endsWith('.js'))) {
    for (const m of readFileSync(f, 'utf8').matchAll(/\bt\(\s*['"]([\w.-]+)['"]/g)) used.add(m[1]);
  }
  assert.ok(used.size > 20, `only ${used.size} keys found`);
  assert.deepEqual([...used].filter((k) => !(k in en)), []);
});

test('no value contains an em dash', () => {
  for (const l of ['en', 'si', 'ta']) {
    const bad = Object.entries(load(l)).filter(([, v]) => String(v).includes('—'));
    assert.deepEqual(bad, [], l);
  }
});

test('t() falls back to en and fills vars', async () => {
  const { makeT } = await import('../public/i18n.js');
  const t = makeT({ hi: 'Hello {name}', only: 'EN' }, { hi: 'ආයුබෝවන් {name}' });
  assert.equal(t('hi', { name: 'Nimal' }), 'ආයුබෝවන් Nimal');
  assert.equal(t('only'), 'EN');
  assert.equal(t('nope'), 'nope');
});
