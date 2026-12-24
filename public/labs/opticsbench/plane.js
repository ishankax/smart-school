// Plane mirror: turn the torch; the angle of reflection equals the angle of incidence, and the torch's image sits as far
// behind the mirror as the torch is in front of it.
import { svg, range, fmt, nums } from '../index.js';
import { reflect, planeMirror } from './logic.js';
import { bench, ray, line, dashed, text, arc, tryThis, rad, IMG } from './draw.js';
import { handle } from './drag.js';
const MX = 250, MY = 120, R = 105, CM = 7; // mirror x, hit point y, torch distance (px), px per cm
export default function plane(el, { t, met }) {
  const L = (k) => t(`lab.opticsbench.${k}`);
  el.innerHTML = `<div class="lab-svg" id="pic"></div>
    <div class="lab-row">${range('obi', L('incidence'), 0, 80, 1, 25)}</div>
    <div class="lab-nums" id="nums" aria-live="polite"></div><p class="lab-goal" id="goal"></p>`;
  const pic = bench(t), g = svg('g'), slider = el.querySelector('#obi');
  const hatch = svg('g');
  for (let y = 24; y <= 216; y += 12) hatch.append(line(MX + 2, y, MX + 10, y - 8, { opacity: 0.5 }));
  pic.append(svg('rect', { x: MX, y: 20, width: 4, height: 200, fill: '#64748b' }), hatch, text(MX + 28, 234, L('mirror')), g);
  el.querySelector('#pic').append(pic);
  let i = Number(slider.value);
  const set = (v) => { i = v; slider.value = v; draw(); };
  const torch = handle(pic, { label: L('dragTorch'), min: 0, max: 80, step: 1, big: 10, get: () => i, set,
    fromPoint: (p) => (Math.atan2(MY - p.y, MX - p.x) * 180) / Math.PI, text: (v) => `${v}°` });
  slider.oninput = () => set(Number(slider.value));
  const draw = () => {
    const r = reflect(i), c = Math.cos(rad(i)), s = Math.sin(rad(i));
    const T = [MX - R * c, MY - R * s], I = [MX + R * c, MY - R * s], out = [MX - 140 * c, MY + 140 * s];
    el.querySelector('#obi-v').textContent = `${i}°`;
    g.replaceChildren(
      dashed(MX - 150, MY, MX, MY), text(MX - 150, MY - 6, L('normal'), { 'text-anchor': 'start', 'font-size': 12 }),
      dashed(T[0], T[1], I[0], I[1]),
      ray([T, [MX, MY], out]), ray([[MX, MY], I], true, IMG),
      arc(MX, MY, 30, 180, 180 + Math.max(i, 0.01), RAY_I), arc(MX, MY, 38, 180 - Math.max(r, 0.01), 180, RAY_R),
      text(MX - 52 * Math.cos(rad(i / 2)), MY - 52 * Math.sin(rad(i / 2)) + 4, 'i', { 'font-style': 'italic', fill: RAY_I }),
      text(MX - 52 * Math.cos(rad(r / 2)), MY + 52 * Math.sin(rad(r / 2)) + 4, 'r', { 'font-style': 'italic', fill: RAY_R }),
      torchShape(T, i), svg('circle', { cx: I[0], cy: I[1], r: 7, fill: 'none', stroke: IMG, 'stroke-width': 2, 'stroke-dasharray': '3 3' }),
      text(I[0], I[1] - 12, L('image'), { fill: IMG, 'font-size': 12 }),
    );
    torch.place(T[0], T[1], 60, 60);
    const d = planeMirror((R * c) / CM);
    nums(el, [[L('incidence'), `${i}°`], [L('reflection'), `${r}°`], [L('front'), `${fmt(R * c / CM, 1)} cm`], [L('behind'), `${fmt(-d.v, 1)} cm`]]);
    const ok = Math.round(i) === 40;
    tryThis(el, t, 'lab.opticsbench.plane.goal', ok);
    if (ok) met();
  };
  draw();
}
const RAY_I = '#2563eb', RAY_R = '#16a34a';
// A torch at p pointing along the incident ray (angle a below the horizontal).
const torchShape = (p, a) => {
  const g = svg('g', { transform: `translate(${p[0].toFixed(1)} ${p[1].toFixed(1)}) rotate(${a})` });
  g.append(svg('rect', { x: -30, y: -6, width: 22, height: 12, rx: 3, fill: '#334155' }),
    svg('path', { d: 'M-8 -6 L0 -9 V9 L-8 6 Z', fill: '#475569' }), svg('circle', { cx: 0, cy: 0, r: 4, fill: '#fde047' }));
  return g;
};
