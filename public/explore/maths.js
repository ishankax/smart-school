// Quick maths rounds: one question for a grade and four answer choices. Pure, so tests run in Node.
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const rnd = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1));
const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

// One maths question for a grade: { q, a } with whole-number answers.
export function mathsQuestion(grade) {
  const g = Math.min(5, Math.max(1, Number(grade) || 3));
  const kinds = [['+', 10], ['+', 20, '-'], ['+', 100, '-', 'x'], ['-', 1000, 'x', '+'], ['x', 1000, '/', '-']][g - 1];
  const max = kinds[1];
  const op = pick(kinds.filter((k) => typeof k === 'string'));
  if (op === 'x') { const a = rnd(2, g < 4 ? 5 : 10), b = g < 4 ? pick([2, 5, 10]) : rnd(2, 10); return { q: `${a} × ${b}`, a: a * b }; }
  if (op === '/') { const b = rnd(2, 10), a = rnd(2, 10); return { q: `${a * b} ÷ ${b}`, a }; }
  const a = rnd(1, max - 1), b = rnd(1, max - a);
  return op === '+' ? { q: `${a} + ${b}`, a: a + b } : { q: `${a + b} − ${b}`, a };
}

// Four answer choices around the right one, all different and not negative.
export function choices(right) {
  const near = shuffle([1, 2, 3, 4, 5, 10].flatMap((d) => [right - d, right + d]).filter((v) => v >= 0));
  return shuffle([right, ...near.slice(0, 3)]);
}

