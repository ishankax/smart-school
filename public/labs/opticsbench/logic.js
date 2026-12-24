// Optics bench: pure maths for mirrors, lenses, refraction and the prism (no DOM, tested in test/opticsbench.test.js).
// Real-is-positive, like lensImage: u > 0 real object; f > 0 converging (concave mirror, convex lens), f < 0 diverging.
import { lensImage } from '../logic.js';
export { lensImage };
const rad = (d) => (d * Math.PI) / 180, deg = (r) => (r * 180) / Math.PI;
// 1/u + 1/v = 1/f. v > 0: real, in front of the mirror; v < 0: virtual, behind it. m = -v/u.
export const mirrorImage = (u, f) => { if (u === f) return { v: Infinity, m: Infinity }; const v = (u * f) / (u - f); return { v, m: -v / u }; };
export const planeMirror = (u) => ({ v: -u, m: 1 });
// What the image is like, from v and m. |m| within 0.02 of 1 counts as the same size.
export const describe = (v, m) => {
  const a = Math.abs(m);
  return { real: v > 0, upright: m > 0, size: Math.abs(a - 1) <= 0.02 ? 'same' : a > 1 ? 'larger' : 'smaller' };
};
export const reflect = (i) => i;
// n1 sin i = n2 sin r. Angles in degrees; null when the light is totally reflected inside.
export const snell = (n1, n2, i) => { const s = (n1 * Math.sin(rad(i))) / n2; return s > 1 ? null : deg(Math.asin(s)); };
export const critical = (n1, n2) => (n1 <= n2 ? null : deg(Math.asin(n2 / n1)));
export const N = { air: 1.0, water: 1.33, glass: 1.5, diamond: 2.42 };
// Crown glass refractive index for a wavelength in nm (Cauchy's formula).
export const cauchy = (lambdaNm) => 1.5046 + 4200 / lambdaNm ** 2;
export const SPECTRUM = [['red', 700, '#ef4444'], ['orange', 620, '#f97316'], ['yellow', 580, '#facc15'], ['green', 530, '#22c55e'],
  ['blue', 470, '#3b82f6'], ['indigo', 445, '#6366f1'], ['violet', 400, '#a855f7']].map(([name, nm, color]) => ({ name, nm, color }));
// A ray through a prism of apex angle A: r1 at the first face, r2 at the second, e out, d = i + e - A (all degrees).
export const prism = (A, n, i) => {
  const r1 = deg(Math.asin(Math.sin(rad(i)) / n)), r2 = A - r1, s = n * Math.sin(rad(r2));
  if (s > 1) return { r1, r2, e: null, d: null };
  const e = deg(Math.asin(s));
  return { r1, r2, e, d: i + e - A };
};
export const minDeviation = (A, n) => 2 * deg(Math.asin(n * Math.sin(rad(A / 2)))) - A;
// The angle of incidence that gives minimum deviation (the ray inside runs parallel to the base).
export const minDevIncidence = (A, n) => deg(Math.asin(n * Math.sin(rad(A / 2))));
export const EXPERIMENTS = ['plane', 'mirrors', 'lenses', 'refraction', 'prism'];
const P = 'lab.opticsbench.';
// Every lab.opticsbench.* key the lab uses, including the ones built from N, SPECTRUM and EXPERIMENTS.
export const KEYS = [
  ...['name', 'short', 'how', 'goal', 'pick', 'pic', 'object', 'image', 'focal', 'axis', 'F', 'C', 'F2', 'normal', 'incidence',
    'reflection', 'refraction', 'critical', 'deviation', 'minDev', 'real', 'virtual', 'upright', 'inverted', 'larger', 'smaller',
    'same', 'none', 'u', 'v', 'm', 'kind', 'top', 'bottom', 'tir', 'snell', 'front', 'behind', 'spread', 'tried', 'prismAngle',
    'mirror', 'objectPos', 'lensPos', 'dragTorch', 'dragObject', 'dragLens', 'concaveM', 'convexM', 'convexL',
    'concaveL', 'goalConvex', 'goalConcave'].map((k) => P + k),
  ...EXPERIMENTS.flatMap((x) => [`${P}${x}.name`, `${P}${x}.how`, ...(x === 'lenses' ? [] : [`${P}${x}.goal`])]),
  ...Object.keys(N).map((k) => P + k),
  ...SPECTRUM.map((c) => P + c.name),
];
