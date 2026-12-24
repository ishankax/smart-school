// Rules for the on-screen activity of a unit (lesson kind "activity"): eight task types. Same shape rules as
// lms_core::activity::valid and scripts/lessons/activities.py; keep the three in step. Every type is answered by
// tapping except num, where the child types a number (read by parseNum). `rand` returns numbers in [0, 1), like
// Math.random.

import { FIGURES } from './figures.js';

const str = (s) => typeof s === 'string' && s.trim() !== '' && [...s].length <= 300;
const idx = (i, n) => Number.isInteger(i) && i >= 0 && i < n;
const arr = (a, min, max) => Array.isArray(a) && a.length >= min && a.length <= max;

/** True when a task can be shown; bad tasks are skipped instead of breaking the lesson. */
export function taskOk(x) {
  if (!x || !str(x.q)) return false;
  switch (x.t) {
    case 'choose': return arr(x.opts, 2, 4) && x.opts.every(str) && idx(x.a, x.opts.length);
    case 'tf': return typeof x.a === 'boolean';
    case 'sort': return arr(x.groups, 2, 3) && x.groups.every(str) && arr(x.items, 2, 8)
      && x.items.every((p) => Array.isArray(p) && str(p[0]) && idx(p[1], x.groups.length));
    case 'match': return arr(x.pairs, 2, 6) && x.pairs.every((p) => Array.isArray(p) && str(p[0]) && str(p[1]));
    case 'order': return arr(x.steps, 2, 6) && x.steps.every(str);
    case 'count': return Number.isInteger(x.n) && x.n >= 1 && x.n <= 20;
    case 'num': return typeof x.a === 'number' && Number.isFinite(x.a) && (x.tol == null || (typeof x.tol === 'number' && Number.isFinite(x.tol) && x.tol >= 0)) && (x.unit == null || short(x.unit, 12));
    case 'fill': return str(x.text) && x.text.split('___').length === 2 && arr(x.opts, 2, 4) && x.opts.every(str) && idx(x.a, x.opts.length);
    default: return false;
  }
}

/** Hands-on task types of lab packs (lesson kind "lab"); same rules as lms_core::activity::valid_lab. */
export const LAB_TYPES = ['label', 'trace', 'build', 'record', 'spot'];
const short = (s, n) => typeof s === 'string' && s.trim() !== '' && [...s].length <= n;
export function labTaskOk(x) {
  if (!x || !str(x.q)) return false;
  switch (x.t) {
    case 'label': {
      const f = FIGURES[x.fig];
      if (!f || !arr(x.parts, 2, 8)) return false;
      const keys = x.parts.map((p) => Array.isArray(p) && p[0]);
      return new Set(keys).size === keys.length && x.parts.every((p) => p.length === 2 && f.parts[p[0]] && str(p[1]));
    }
    case 'trace': return arr(x.glyphs, 1, 4) && x.glyphs.every((g) => short(g, 6));
    case 'build': return arr(x.pieces, 2, 8) && x.pieces.every((p) => short(p, 40))
      && (x.extra == null || (arr(x.extra, 0, 4) && x.extra.every((p) => short(p, 40) && !x.pieces.includes(p))));
    case 'record': return arr(x.fields, 1, 6) && x.fields.every((f) => short(f, 60))
      && (x.max == null || (Number.isInteger(x.max) && x.max >= 1 && x.max <= 100));
    case 'spot': {
      if (!arr(x.items, 4, 12) || !x.items.every((p) => Array.isArray(p) && p.length === 2 && str(p[0]) && typeof p[1] === 'boolean')) return false;
      const yes = x.items.filter((p) => p[1]).length;
      return yes > 0 && yes < x.items.length;
    }
    default: return taskOk(x);
  }
}
/** A lab pack body (JSON text) as { title, intro, tasks } with good tasks only; null when unreadable or empty. */
export function parseLab(body) {
  try {
    const v = JSON.parse(body || '');
    const tasks = Array.isArray(v?.tasks) ? v.tasks.filter(labTaskOk) : [];
    return short(v?.title, 80) && tasks.length ? { title: v.title, intro: str(v.intro) ? v.intro : '', tasks } : null;
  } catch { return null; }
}
/** Label: where each number goes. Anchors left of the middle get the left column (x -12), the rest the right (212);
 * in a column numbers keep their parts' order top to bottom, at least 22 apart, inside 10..190. */
export function calloutSpots(anchors) {
  const out = anchors.map(() => null);
  for (const left of [true, false]) {
    const ids = anchors.map((a, i) => i).filter((i) => (anchors[i][0] < 100) === left).sort((a, b) => anchors[a][1] - anchors[b][1]);
    let y = -Infinity;
    const ys = ids.map((i) => (y = Math.max(anchors[i][1], y + 22, 10)));
    const over = ys.length ? Math.max(0, ys[ys.length - 1] - 190) : 0;
    ids.forEach((i, n) => { out[i] = [left ? -12 : 212, Math.max(10, ys[n] - over)]; });
  }
  return out;
}
/** Spot: right when exactly the items to find are picked. */
export const spotRight = (items, picked) => items.every((p, i) => p[1] === picked.has(i));
/** Build: the next piece wanted after `k` right taps; the same text anywhere counts. */
export const buildNext = (pieces, k, tapped) => pieces[k] === tapped;
/** Build: how the finished pieces read (no gap between letter pieces, a space between words). */
export const buildJoin = (x) => x.pieces.join(x.sep ?? (x.pieces.every((p) => [...p].length <= 3) ? '' : ' '));
/** Trace: share of the letter covered by the child's ink, and share of ink far from the letter (both 0..1). */
export function traceScore(glyph, near, ink) {
  let g = 0, gHit = 0, k = 0, kOut = 0;
  for (let i = 3; i < glyph.length; i += 4) {
    const on = glyph[i] > 40, drawn = ink[i] > 40;
    if (on) { g++; if (drawn) gHit++; }
    if (drawn) { k++; if (near[i] <= 40) kOut++; }
  }
  return { cover: g ? gHit / g : 0, stray: k ? kOut / k : 1 };
}
export const traceOk = ({ cover, stray }) => cover >= 0.5 && stray <= 0.35;

/** The tasks of an activity body (JSON text), good ones only; [] for anything unreadable. */
export function parseTasks(body) {
  try {
    const v = JSON.parse(body || '');
    return Array.isArray(v?.tasks) ? v.tasks.filter(taskOk) : [];
  } catch { return []; }
}

/** A typed number: spaces dropped, a Unicode minus allowed, "1,000" read as 1000; null for anything else ("3,5",
 * "1e3", ""), so a decimal comma is refused instead of misread. */
export function parseNum(s) {
  let v = String(s).replace(/\s+/g, '').replace(/\u2212/g, '-');
  if (/^[-+]?\d{1,3}(,\d{3})+(\.\d+)?$/.test(v)) v = v.replace(/,/g, '');
  return /^[-+]?(\d+(\.\d*)?|\.\d+)$/.test(v) ? Number(v) : null;
}

/**
 * Is the answer right? choose: option index; tf: boolean; sort: group index per item; match: for each left side,
 * the index of the right side picked (pairs order); order: original step indexes in the order chosen; count: number; num: a number or typed text, right within "tol";
 * fill: option index.
 */
export function check(x, ans) {
  switch (x.t) {
    case 'choose': return ans === x.a;
    case 'tf': return ans === x.a;
    case 'sort': return Array.isArray(ans) && ans.length === x.items.length && x.items.every((p, i) => ans[i] === p[1]);
    case 'match':
    case 'order': {
      const n = x.t === 'match' ? x.pairs.length : x.steps.length;
      return Array.isArray(ans) && ans.length === n && ans.every((v, i) => v === i);
    }
    case 'count': return Number(ans) === x.n;
    case 'num': { const n = typeof ans === 'number' ? ans : parseNum(ans); return n !== null && Math.abs(n - x.a) <= (x.tol ?? 0) + 1e-9; }
    case 'fill': return ans === x.a;
    default: return false;
  }
}

/** Match buttons: each distinct right side once (`texts`), and for each pair the index of its text (`want`). */
export function matchRights(pairs) {
  const texts = [...new Set(pairs.map((p) => p[1]))];
  return { texts, want: pairs.map((p) => texts.indexOf(p[1])) };
}
/** A shuffled copy (Fisher-Yates); when it comes out unchanged and can change, the first two swap. */
export function shuffle(a, rand = Math.random) {
  const b = [...a];
  for (let j = b.length - 1; j > 0; j--) {
    const k = Math.floor(rand() * (j + 1));
    [b[j], b[k]] = [b[k], b[j]];
  }
  if (b.length > 1 && b.every((v, i) => v === a[i])) [b[0], b[1]] = [b[1], b[0]];
  return b;
}

/** "pic:<key>" (or a bare key for task.pic) to a picture from pictures.json items, or null to show the text. */
export function picOf(s, pics) {
  const k = String(s || '').replace(/^pic:/, '');
  return pics?.find((p) => p.k === k) || null;
}

/** Full lesson text split at "# " headings into steps; text without headings is one step; empty is none. */
export function splitSteps(body) {
  const parts = String(body || '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const steps = [];
  for (const p of parts) {
    if (/^#\s/.test(p) || !steps.length) steps.push([p]);
    else steps[steps.length - 1].push(p);
  }
  return steps;
}

/**
 * The full lesson as screens: one per step, quick checks after steps, the rest as the activity on the last screen.
 * Tasks with "after": n follow step n; when none are named, one task follows every second step.
 * Returns [{ text: [paragraphs], checks: [tasks] } | { activity: [tasks] }].
 */
export function lessonScreens(steps, tasks) {
  const named = tasks.some((x) => Number.isInteger(x.after));
  const checks = new Map();
  let rest = [...tasks];
  if (named) {
    rest = tasks.filter((x) => !(Number.isInteger(x.after) && x.after >= 1 && x.after <= steps.length));
    tasks.filter((x) => !rest.includes(x)).forEach((x) => checks.set(x.after, [...(checks.get(x.after) || []), x]));
  } else {
    for (let s = 2; s <= steps.length && rest.length > 1; s += 2) checks.set(s, [rest.shift()]);
  }
  const screens = steps.map((p, k) => ({ text: p, checks: checks.get(k + 1) || [] }));
  if (rest.length) screens.push({ activity: rest });
  return screens;
}
