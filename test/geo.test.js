// Map maths for #/maps: globe (orthographic) and flat Sri Lanka map projections, and SVG path building.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ortho, globePath, flatFit, flatPath, flatPoint, flatLine, globeLine } from '../public/explore/geo.js';

const near = (a, b) => Math.abs(a - b) < 1e-9;

test('the globe centre point is in the middle and visible', () => {
  const p = ortho(80, 7, [80, 7]);
  assert.ok(near(p.x, 0) && near(p.y, 0) && p.visible);
});

test('north is up and east is right on the globe', () => {
  assert.ok(ortho(80, 20, [80, 7]).y < 0);
  assert.ok(ortho(90, 7, [80, 7]).x > 0);
});

test('the far side of the globe is hidden', () => {
  assert.equal(ortho(-100, -7, [80, 7]).visible, false);
});

test('a country on the far side draws nothing, a near one draws a closed path', () => {
  const square = (lon, lat) => [[[[lon, lat], [lon + 2, lat], [lon + 2, lat + 2], [lon, lat + 2], [lon, lat]]]];
  assert.equal(globePath(square(-100, -7), [80, 7], 100), '');
  assert.match(globePath(square(79, 6), [80, 7], 100), /^M[^Z]+Z$/);
});

test('hidden points of a half-visible ring sit on the globe edge', () => {
  const d = globePath([[[[150, 0], [190, 0], [190, 10], [150, 10], [150, 0]]]], [80, 7], 100);
  const pts = d.replace(/[MZ]/g, '').split('L').map((s) => s.split(',').map(Number));
  for (const [x, y] of pts) assert.ok(Math.hypot(x, y) <= 100.08);
  assert.ok(pts.some(([x, y]) => Math.abs(Math.hypot(x, y) - 100) < 0.08));
});

test('the flat map fits Sri Lanka into the box with north up', () => {
  const lka = JSON.parse(readFileSync(new URL('../public/explore/geo/lka.json', import.meta.url)));
  const all = lka.districts.map((d) => d.p);
  const fit = flatFit(all, 300, 500);
  const jaffna = flatPath(lka.districts.find((d) => d.k === 'jaffna').p, fit);
  const matara = flatPath(lka.districts.find((d) => d.k === 'matara').p, fit);
  const ys = (d) => d.replace(/[MZ]/g, ' ').split(/[ L]+/).filter(Boolean).map((s) => Number(s.split(',')[1]));
  assert.ok(Math.max(...ys(jaffna)) < Math.min(...ys(matara)), 'Jaffna is above Matara');
  for (const d of all.map((p) => flatPath(p, fit))) {
    for (const s of d.replace(/[MZ]/g, ' ').split(/[ L]+/).filter(Boolean)) {
      const [x, y] = s.split(',').map(Number);
      assert.ok(x >= -0.06 && x <= 300.06 && y >= -0.06 && y <= 500.06, `${x},${y} inside the box`);
    }
  }
});

test('map data has every province and district named in three languages', () => {
  const lka = JSON.parse(readFileSync(new URL('../public/explore/geo/lka.json', import.meta.url)));
  assert.equal(lka.provinces.length, 9);
  assert.equal(lka.districts.length, 25);
  const keys = new Set(lka.provinces.map((p) => p.k));
  for (const x of [...lka.provinces, ...lka.districts]) assert.ok(x.en && x.si && x.ta && x.p.length, x.en);
  for (const d of lka.districts) assert.ok(keys.has(d.prov), d.en);
});

test('a river line lifts the pen where it goes round the back of the globe', () => {
  assert.equal(globeLine([[[-100, 0], [-90, 0]]], [80, 7], 100), '');
  const d = globeLine([[[70, 0], [80, 0], [175, 0], [-170, 0], [90, 5]]], [80, 7], 100);
  assert.equal((d.match(/M/g) || []).length, 2);
  assert.ok(!d.includes('Z'));
});

test('flat points and lines use the same box as the flat map', () => {
  const fit = flatFit([[[[[80, 6], [82, 6], [82, 10], [80, 10], [80, 6]]]]], 300, 500);
  const [x0, y0] = flatPoint([80, 10], fit), [x1, y1] = flatPoint([82, 6], fit);
  assert.ok(x1 > x0 && y1 > y0);
  assert.equal(flatLine([[[80, 10], [82, 6]]], fit), `M${x0},${y0}L${x1},${y1}`);
});
