// Prism: white light enters a 60° glass prism and splits into colours, because each colour has its own refractive
// index (Cauchy). Turn the beam to find the angle of minimum deviation.
import { svg, range, fmt, nums } from '../index.js';
import { SPECTRUM, cauchy, prism as through, minDeviation, minDevIncidence } from './logic.js';
import { bench, ray, text, tryThis, rad } from './draw.js';
import { handle } from './drag.js';
const A = 60, SIDE = 170, AP = [170, 30], SPREAD = 8; // apex angle, side (px), apex point, how much wider the colours are drawn
const BL = [AP[0] - SIDE / 2, AP[1] + SIDE * Math.sin(rad(60))], BR = [AP[0] + SIDE / 2, BL[1]];
const E = [(AP[0] + BL[0]) / 2, (AP[1] + BL[1]) / 2]; // the beam enters at the middle of the left face
const dir = (a) => [Math.cos(rad(a)), Math.sin(rad(a))];
// Where the ray from p along d meets the right face (null if it misses it).
const onRight = (p, d) => {
  const ex = BR[0] - AP[0], ey = BR[1] - AP[1], den = d[0] * ey - d[1] * ex;
  const s = ((p[0] - AP[0]) * ey - (p[1] - AP[1]) * ex) / -den, k = ((p[0] - AP[0]) * d[1] - (p[1] - AP[1]) * d[0]) / -den;
  return s > 0 && k >= 0 && k <= 1 ? [p[0] + s * d[0], p[1] + s * d[1]] : null;
};
export default function prism(el, { t, met }) {
  const L = (k) => t(`lab.opticsbench.${k}`), INK = '#e2e8f0';
  el.innerHTML = `<div class="lab-svg" id="pic"></div>
    <div class="lab-row">${range('obp', L('incidence'), 30, 85, 0.5, 65)}</div>
    <p class="small soft">${L('spread')}</p>
    <div class="lab-nums" id="nums" aria-live="polite"></div><p class="lab-goal" id="goal"></p>`;
  const pic = bench(t), g = svg('g');
  pic.append(svg('rect', { x: 0, y: 0, width: 400, height: 240, rx: 10, fill: '#0f172a' }),
    svg('path', { d: `M${AP} L${BL} L${BR} Z`, fill: 'rgba(186,230,253,.18)', stroke: '#bae6fd', 'stroke-width': 2 }),
    text(AP[0], AP[1] + 34, `${A}°`, { fill: INK, 'font-size': 12 }), g);
  el.querySelector('#pic').append(pic);
  const slider = el.querySelector('#obp');
  let i = Number(slider.value);
  const set = (v) => { i = v; slider.value = v; draw(); };
  const beam = handle(pic, { label: L('dragTorch'), min: 30, max: 85, step: 0.5, big: 5, get: () => i, set,
    fromPoint: (p) => 30 - (Math.atan2(E[1] - p.y, E[0] - p.x) * 180) / Math.PI, text: (v) => `${v}°` });
  slider.oninput = () => set(Number(slider.value));
  const yellow = SPECTRUM.find((c) => c.name === 'yellow'), ny = cauchy(yellow.nm);
  const draw = () => {
    el.querySelector('#obp-v').textContent = `${i}°`;
    const din = dir(30 - i), S = [E[0] - 130 * din[0], E[1] - 130 * din[1]];
    const n = [Math.cos(rad(30)), Math.sin(rad(30))];
    g.replaceChildren(svg('line', { x1: E[0] - 45 * n[0], y1: E[1] - 45 * n[1], x2: E[0] + 35 * n[0], y2: E[1] + 35 * n[1], stroke: INK, 'stroke-dasharray': '5 4', opacity: 0.6 }),
      ray([S, E], false, '#94a3b8', 6), ray([S, E], false, '#ffffff', 3));
    const res = SPECTRUM.map((c) => ({ c, ...through(A, cauchy(c.nm), i) })), ref = res.find((x) => x.c === yellow);
    const mid = ref.e === null ? null : -30 + ref.e;
    for (const x of res) {
      const X = onRight(E, dir(30 - x.r1));
      if (!X) continue;
      g.append(ray([E, X], false, x.c.color, 1.5));
      if (x.e === null || mid === null) continue;
      const a = mid + SPREAD * (-30 + x.e - mid), o = dir(a);
      g.append(ray([X, [X[0] + 320 * o[0], X[1] + 320 * o[1]]], false, x.c.color, 3));
    }
    beam.place(S[0], S[1], 60, 60);
    const red = res[0], violet = res[res.length - 1], deg = (d) => (d === null ? '-' : `${fmt(d, 1)}°`);
    const ok = Math.abs(i - minDevIncidence(A, ny)) <= 1;
    const rows = [[L('prismAngle'), `${A}°`], [L('incidence'), `${i}°`], [`${L('deviation')} (${L('red')})`, deg(red.d)],
      [`${L('deviation')} (${L('yellow')})`, deg(ref.d)], [`${L('deviation')} (${L('violet')})`, deg(violet.d)]];
    if (ok) rows.push([`${L('minDev')} (${L('yellow')})`, deg(minDeviation(A, ny))]);
    nums(el, rows);
    tryThis(el, t, 'lab.opticsbench.prism.goal', ok);
    if (ok) met();
  };
  draw();
}
