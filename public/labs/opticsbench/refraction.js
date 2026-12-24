// Refraction: a ray crosses from one material into another (n1 sin i = n2 sin r). Going from the denser material,
// past the critical angle all the light reflects back (total internal reflection).
import { svg, range, fmt, nums } from '../index.js';
import { N, snell, critical } from './logic.js';
import { bench, ray, dashed, text, arc, tryThis, toggles, buttons, rad } from './draw.js';
import { handle } from './drag.js';
const HX = 200, BY = 120, R = 110; // hit point, ray length (px)
const FILL = { air: '#f8fafc', water: '#bfdbfe', glass: '#ccfbf1', diamond: '#e9d5ff' };
const RAY_I = '#2563eb', RAY_R = '#16a34a';
export default function refraction(el, { t, met }) {
  const L = (k) => t(`lab.opticsbench.${k}`), mats = Object.keys(N).map((k) => [k, L(k)]);
  el.innerHTML = `<div class="lab-row" id="m1"><span>${L('top')}:</span>${buttons(mats)}</div>
    <div class="lab-row" id="m2"><span>${L('bottom')}:</span>${buttons(mats)}</div>
    <div class="lab-svg" id="pic"></div>
    <div class="lab-row">${range('obr', L('incidence'), 0, 89, 0.5, 30)}</div>
    <div class="lab-nums" id="nums" aria-live="polite"></div><p class="lab-say" id="say" aria-live="polite"></p><p class="lab-goal" id="goal"></p>`;
  const pic = bench(t), r1 = svg('rect', { x: 0, y: 0, width: 400, height: BY }), r2 = svg('rect', { x: 0, y: BY, width: 400, height: 120 });
  const n1t = text(6, 18, '', { 'text-anchor': 'start' }), n2t = text(6, 232, '', { 'text-anchor': 'start' }), g = svg('g');
  pic.append(r1, r2, svg('line', { x1: 0, y1: BY, x2: 400, y2: BY, stroke: '#64748b', 'stroke-width': 1.5 }), n1t, n2t, g);
  el.querySelector('#pic').append(pic);
  const slider = el.querySelector('#obr');
  let i = Number(slider.value), top = 'air', bottom = 'glass';
  const set = (v) => { i = v; slider.value = v; draw(); };
  const src = handle(pic, { label: L('dragTorch'), min: 0, max: 89, step: 0.5, big: 5, get: () => i, set,
    fromPoint: (p) => (Math.atan2(HX - p.x, BY - p.y) * 180) / Math.PI, text: (v) => `${v}°` });
  slider.oninput = () => set(Number(slider.value));
  toggles(el.querySelector('#m1'), (k) => { top = k; draw(); })(top);
  toggles(el.querySelector('#m2'), (k) => { bottom = k; draw(); })(bottom);
  const draw = () => {
    const n1 = N[top], n2 = N[bottom], r = snell(n1, n2, i), c = critical(n1, n2), s = Math.sin(rad(i)), co = Math.cos(rad(i));
    el.querySelector('#obr-v').textContent = `${i}°`;
    r1.setAttribute('fill', FILL[top]); r2.setAttribute('fill', FILL[bottom]);
    n1t.textContent = `${L(top)} (n = ${n1.toFixed(2)})`; n2t.textContent = `${L(bottom)} (n = ${n2.toFixed(2)})`;
    const S = [HX - R * s, BY - R * co], tir = r === null;
    // The reflected part: faint normally, all of the light with total internal reflection.
    const back = ray([[HX, BY], [HX + R * s, BY - R * co]], false, '#f59e0b', tir ? 2.5 : 1.2);
    back.setAttribute('opacity', tir ? 1 : 0.4);
    g.replaceChildren(dashed(HX, 26, HX, 214), text(HX + 4, 36, L('normal'), { 'text-anchor': 'start', 'font-size': 12 }),
      ray([S, [HX, BY]], false, '#f59e0b', 2.5), back,
      arc(HX, BY, 30, 270 - Math.max(i, 0.01), 270, RAY_I),
      text(HX - 44 * Math.sin(rad(i / 2)), BY - 44 * Math.cos(rad(i / 2)) + 4, 'i', { 'font-style': 'italic', fill: RAY_I }),
      svg('circle', { cx: S[0], cy: S[1], r: 6, fill: '#fde047', stroke: '#334155', 'stroke-width': 2 }));
    if (!tir) g.append(ray([[HX, BY], [HX + 140 * Math.sin(rad(r)), BY + 140 * Math.cos(rad(r))]], false, '#f59e0b', 2.5),
      arc(HX, BY, 30, 90 - Math.max(r, 0.01), 90, RAY_R),
      text(HX + 44 * Math.sin(rad(r / 2)), BY + 44 * Math.cos(rad(r / 2)) + 4, 'r', { 'font-style': 'italic', fill: RAY_R }));
    src.place(S[0], S[1], 60, 60);
    const lhs = n1 * s, rows = [[L('incidence'), `${i}°`], [L('refraction'), tir ? '-' : `${fmt(r, 1)}°`],
      [L('snell'), tir ? `${n1.toFixed(2)} × sin ${i}° = ${lhs.toFixed(3)} > ${n2.toFixed(2)}` : `${n1.toFixed(2)} × sin ${i}° = ${lhs.toFixed(3)} = ${n2.toFixed(2)} × sin ${fmt(r, 1)}°`]];
    if (c !== null) rows.push([L('critical'), `${fmt(c, 1)}°`]);
    nums(el, rows);
    el.querySelector('#say').textContent = tir ? L('tir') : '';
    const ok = top === 'glass' && bottom === 'air' && Math.abs(i - critical(N.glass, N.air)) <= 1;
    tryThis(el, t, 'lab.opticsbench.refraction.goal', ok);
    if (ok) met();
  };
  draw();
}
