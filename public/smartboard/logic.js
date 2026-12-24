// Board mode logic with no DOM, so node --test covers it.
import { parseTasks, splitSteps, lessonScreens, shuffle } from '../activities/logic.js';

/**
 * A unit's lesson as board screens, in teaching order: title, intro, lesson video (when on R2), each lesson step with
 * its quick checks, the activity, the practical, labs, and an end screen.
 * d: GET /api/units/{id}/lessons; tl: lesson language; labs: labsForUnit(id); hasVideo: R2 video exists.
 */
export function boardScreens(d, tl, labs = [], hasVideo = false) {
  const one = (k) => d.lessons.find((x) => x.kind === k && x.lang === tl);
  const s = [{ type: 'title' }];
  const intro = one('intro');
  if (intro?.body || intro?.video) s.push({ type: 'intro', lesson: intro });
  if (hasVideo) s.push({ type: 'video' });
  const full = one('full');
  if (full?.video) s.push({ type: 'yt', id: full.video });
  for (const x of lessonScreens(splitSteps(full?.body), parseTasks(one('activity')?.body))) {
    s.push(x.activity ? { type: 'activity', tasks: x.activity } : { type: 'step', text: x.text, checks: x.checks });
  }
  const pr = one('practical');
  if (pr?.body || pr?.video) s.push({ type: 'practical', lesson: pr });
  if (labs.length) s.push({ type: 'labs', labs });
  s.push({ type: 'end' });
  return s;
}

/** Keys from keyboards and presenter clickers (which send Page Up/Down, arrows, B or .) to board actions. */
export function keyAction(key) {
  return {
    ArrowRight: 'next', ArrowDown: 'next', PageDown: 'next', ' ': 'next',
    ArrowLeft: 'prev', ArrowUp: 'prev', PageUp: 'prev', Backspace: 'prev',
    Home: 'first', End: 'last', b: 'blank', B: 'blank', '.': 'blank', f: 'full', F: 'full', Escape: 'escape',
  }[key] || null;
}

/** The screen index after an action, kept inside 0..n-1. */
export function move(at, n, action) {
  const to = { next: at + 1, prev: at - 1, first: 0, last: n - 1 }[action] ?? at;
  return Math.max(0, Math.min(n - 1, to));
}

/** Name picker: everyone once before anyone repeats. Returns [name, usedAfter]. */
export function pickName(names, used, rand = Math.random) {
  if (!names.length) return [null, []];
  let left = names.filter((x) => !used.includes(x));
  if (!left.length) { used = []; left = [...names]; }
  const name = left[Math.floor(rand() * left.length)];
  return [name, [...used, name]];
}

/** Attendance tap cycle on the board's roll call: not marked → present → absent → late → present. */
export const nextMark = (m) => ({ present: 'absent', absent: 'late', late: 'present' }[m] || 'present');

/**
 * Class quiz questions from a lesson's quick checks. Only one-tap kinds work as a live class vote: choose,
 * true/false and count. Each question: { q, pic, count, opts: [[value, label]], a }; '@true'/'@false' labels are
 * translated when drawn. Options are shuffled once, so the board and every pupil see the same order.
 */
export function quizQuestions(screens, rand = Math.random) {
  return screens.flatMap((s) => s.checks || s.tasks || []).filter((x) => ['choose', 'tf', 'count'].includes(x.t)).map((x) => {
    const base = { q: x.q, pic: x.pic || null };
    if (x.t === 'choose') return { ...base, opts: shuffle(x.opts.map((o, k) => [k, o]), rand), a: x.a };
    if (x.t === 'tf') return { ...base, opts: [[1, '@true'], [0, '@false']], a: x.a ? 1 : 0 };
    const near = [...new Set([x.n, x.n + 1, Math.max(1, x.n - 1), x.n + 2])];
    return { ...base, count: x.n, opts: shuffle(near.map((v) => [v, String(v)]), rand), a: x.n };
  });
}

/** Answers so far (Map pupil id -> value): how many chose each option, how many answered, how many were right. */
export function tally(answers, opts, a) {
  const counts = new Map(opts.map(([v]) => [v, 0]));
  for (const v of answers.values()) if (counts.has(v)) counts.set(v, counts.get(v) + 1);
  return { counts, total: answers.size, right: counts.get(a) || 0 };
}

/**
 * A printable worksheet from a lesson's activity tasks: options shuffled once, and the answer key for each.
 * Letters (A, B, C) name options and right-hand items; numbers order steps.
 */
export function sheetItems(tasks, rand = Math.random) {
  const L = (k) => String.fromCharCode(65 + k);
  return tasks.map((x) => {
    const base = { kind: x.t, q: x.q, pic: x.pic || null };
    if (x.t === 'choose') {
      const order = shuffle(x.opts.map((_, k) => k), rand);
      return { ...base, opts: order.map((k) => x.opts[k]), key: L(order.indexOf(x.a)) };
    }
    if (x.t === 'tf') return { ...base, key: !!x.a };
    if (x.t === 'count') return { ...base, n: x.n, key: String(x.n) };
    if (x.t === 'order') {
      const order = shuffle(x.steps.map((_, k) => k), rand);
      return { ...base, steps: order.map((k) => x.steps[k]), key: order.map((k) => String(k + 1)).join(', ') };
    }
    if (x.t === 'match') {
      const order = shuffle(x.pairs.map((_, k) => k), rand);
      return { ...base, left: x.pairs.map((p) => p[0]), right: order.map((k) => x.pairs[k][1]),
        key: x.pairs.map((_, k) => `${k + 1}-${L(order.indexOf(k))}`).join(', ') };
    }
    if (x.t === 'sort') {
      const order = shuffle(x.items.map((_, k) => k), rand);
      return { ...base, groups: x.groups, items: order.map((k) => x.items[k][0]),
        key: order.map((k, i) => `${i + 1}-${x.groups[x.items[k][1]]}`).join(', ') };
    }
    return null;
  }).filter(Boolean);
}
