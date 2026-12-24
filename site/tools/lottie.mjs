// Writes public/anim/stars.json: a small Lottie loop of five reward stars (the app's stars) rising and spinning.
// Kept as code so it can be changed without an animation tool. Run: node tools/lottie.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
const FR = 30, OP = 120;
const ease = { i: { x: [0.4], y: [1] }, o: { x: [0.6], y: [0] } };
const ease3 = { i: { x: 0.4, y: 1 }, o: { x: 0.6, y: 0 } };
const colors = [[1, 0.79, 0.24, 1], [0.98, 0.45, 0.09, 1], [0.31, 0.27, 0.9, 1], [0.08, 0.64, 0.68, 1], [1, 0.88, 0.54, 1]];
const star = (i) => {
  const x = 40 + i * 30, delay = i * 12, size = 0.7 + (i % 3) * 0.2;
  const k = (t, s) => ({ t: (t + delay) % OP, s, ...ease });
  const kp = (t, s) => ({ t: Math.min(OP, t + delay), s, ...ease3 });
  return {
    ddd: 0, ind: i + 1, ty: 4, nm: `star${i}`, sr: 1, ao: 0, ip: 0, op: OP, st: 0, bm: 0,
    ks: {
      o: { a: 1, k: [kp(0, [0]), kp(15, [100]), kp(75, [100]), kp(100, [0])].filter((v, j, a) => j === 0 || v.t > a[j - 1].t) },
      r: { a: 1, k: [kp(0, [0]), kp(100, [i % 2 ? 300 : -300])] },
      p: { a: 1, k: [kp(0, [x, 175, 0]), kp(50, [x + (i % 2 ? 8 : -8), 70, 0]), kp(100, [x, 30, 0])] },
      a: { a: 0, k: [0, 0, 0] },
      s: { a: 1, k: [kp(0, [30 * size, 30 * size, 100]), kp(20, [110 * size, 110 * size, 100]), kp(40, [95 * size, 95 * size, 100])] },
    },
    shapes: [{ ty: 'gr', nm: 'g', it: [
      { ty: 'sr', nm: 'star', sy: 1, d: 1, pt: { a: 0, k: 5 }, p: { a: 0, k: [0, 0] }, r: { a: 0, k: 0 }, ir: { a: 0, k: 9 }, is: { a: 0, k: 30 }, or: { a: 0, k: 20 }, os: { a: 0, k: 30 } },
      { ty: 'fl', nm: 'fill', c: { a: 0, k: colors[i] }, o: { a: 0, k: 100 }, r: 1 },
      { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } },
    ] }],
  };
};
const anim = { v: '5.7.4', fr: FR, ip: 0, op: OP, w: 200, h: 200, nm: 'stars', ddd: 0, assets: [], layers: [0, 1, 2, 3, 4].map(star) };
const dir = new URL('../public/anim/', import.meta.url).pathname;
mkdirSync(dir, { recursive: true });
writeFileSync(dir + 'stars.json', JSON.stringify(anim));
console.log('stars.json', JSON.stringify(anim).length, 'bytes');
