// Shared drawing helpers for the optics bench (400 x 240 bench, SVG units).
import { svg } from '../index.js';
export const W = 400, H = 240;
export const rad = (d) => (d * Math.PI) / 180;
export const RAY = '#f59e0b', IMG = '#dc2626', OBJ = 'var(--primary)';
export const bench = (t, extra = {}) => svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': t('lab.opticsbench.pic'), ...extra });
// An upright (h > 0) or inverted (h < 0) arrow standing on the axis at y = ax.
export const arrow = (x, ax, h, color, dash) => {
  const s = h >= 0 ? 1 : -1;
  return svg('path', { d: `M${x} ${ax} V${ax - h} m-6 ${8 * s} l6 ${-8 * s} 6 ${8 * s}`, stroke: color, 'stroke-width': 3, fill: 'none',
    'stroke-linecap': 'round', 'stroke-dasharray': dash ? '5 4' : '' });
};
// A light ray through the points; dashed for virtual rays (where the light only seems to come from).
export const ray = (pts, dash, color = RAY, width = 1.6) => svg('polyline', { points: pts.map((p) => p.map((n) => +n.toFixed(1)).join(',')).join(' '),
  fill: 'none', stroke: color, 'stroke-width': width, 'stroke-dasharray': dash ? '4 4' : '', 'stroke-linejoin': 'round' });
export const line = (x1, y1, x2, y2, attrs = {}) => svg('line', { x1, y1, x2, y2, stroke: 'currentColor', 'stroke-width': 1, ...attrs });
export const dashed = (x1, y1, x2, y2) => line(x1, y1, x2, y2, { 'stroke-dasharray': '6 4', opacity: 0.7 });
export const text = (x, y, s, attrs = {}) => { const el = svg('text', { x, y, 'font-size': 13, fill: 'currentColor', 'text-anchor': 'middle', ...attrs }); el.textContent = s; return el; };
// The point on the line through p and q at x (keeps going past q).
export const atX = (p, q, x) => [x, p[1] + ((q[1] - p[1]) * (x - p[0])) / (q[0] - p[0])];
// Where an arrow's label goes: just past its tip.
export const tipY = (ax, h) => (h >= 0 ? ax - h - 8 : ax - h + 16);
// A marked point on the axis (F, C, 2F) with its label under it, a little to the right so arrows on the point stay clear.
export const mark = (x, ax, label) => { const g = svg('g'); g.append(svg('circle', { cx: x, cy: ax, r: 3, fill: 'currentColor' }), text(x + 5, ax + 15, label, { 'font-weight': 700, 'text-anchor': 'start' })); return g; };
// An arc of radius r around (cx, cy) from SVG angle a0 to a1 (degrees, a1 > a0, y down).
export const arc = (cx, cy, r, a0, a1, color = 'currentColor') => {
  const p = (a) => `${(cx + r * Math.cos(rad(a))).toFixed(1)} ${(cy + r * Math.sin(rad(a))).toFixed(1)}`;
  return svg('path', { d: `M${p(a0)} A${r} ${r} 0 0 1 ${p(a1)}`, fill: 'none', stroke: color, 'stroke-width': 1.5 });
};
// The "try this" line of one experiment.
export const tryThis = (el, t, key, met) => {
  const g = el.querySelector('#goal');
  g.textContent = `${t(key)}${met ? ` ✓ ${t('lab.goalMet')}` : ''}`;
  g.classList.toggle('met', met);
};
// Words for an image: "real, inverted, same size".
export const kind = (t, d) => [d.real ? 'real' : 'virtual', d.upright ? 'upright' : 'inverted', d.size].map((k) => t(`lab.opticsbench.${k}`)).join(', ');
// Toggle buttons with aria-pressed; returns a setter that marks the chosen one.
export const toggles = (row, onPick) => {
  const bs = [...row.querySelectorAll('button')];
  const set = (k) => bs.forEach((b) => { const on = b.dataset.k === k; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  bs.forEach((b) => (b.onclick = () => { set(b.dataset.k); onPick(b.dataset.k); }));
  return set;
};
export const buttons = (pairs) => pairs.map(([k, label]) => `<button type="button" class="btn ghost" data-k="${k}" aria-pressed="false">${label}</button>`).join('');
