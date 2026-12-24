// Adding vectors: two forces with a size and a direction; their resultant is drawn tip to tail.
import { svg, range, bindRanges, fmt, goal, nums } from './index.js';
import { addVectors } from './logic.js';

export default function vectors(el, { t }) {
  el.innerHTML = `<div class="lab-svg narrow" id="pic"></div>
    <div class="lab-row">${range('m1', t('lab.vectors.size', { n: 1 }), 0, 10, 0.5, 5)}${range('d1', t('lab.vectors.dir', { n: 1 }), 0, 355, 5, 0)}</div>
    <div class="lab-row">${range('m2', t('lab.vectors.size', { n: 2 }), 0, 10, 0.5, 5)}${range('d2', t('lab.vectors.dir', { n: 2 }), 0, 355, 5, 90)}</div>
    <div class="lab-nums" id="nums" aria-live="polite"></div><p class="lab-goal" id="goal"></p>`;
  const S = 12, C = 150;
  const pic = svg('svg', { viewBox: '0 0 300 300', role: 'img', 'aria-label': t('lab.vectors.name') });
  const defs = svg('defs');
  for (const [id, col] of [['h1', '#2563eb'], ['h2', '#16a34a'], ['hr', '#dc2626']]) {
    const m = svg('marker', { id: `vec-${id}`, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto' });
    m.append(svg('path', { d: 'M0 0 L10 5 L0 10 Z', fill: col })); defs.append(m);
  }
  const l1 = svg('line', { stroke: '#2563eb', 'stroke-width': 3, 'marker-end': 'url(#vec-h1)' }), l2 = svg('line', { stroke: '#16a34a', 'stroke-width': 3, 'marker-end': 'url(#vec-h2)' });
  const lr = svg('line', { stroke: '#dc2626', 'stroke-width': 4, 'marker-end': 'url(#vec-hr)' });
  pic.append(defs, svg('path', { d: `M0 ${C} H300 M${C} 0 V300`, stroke: 'var(--line)' }), l1, l2, lr);
  el.querySelector('#pic').append(pic);
  const set = (l, x1, y1, x2, y2) => Object.entries({ x1, y1, x2, y2 }).forEach(([k, v]) => l.setAttribute(k, v));
  const draw = () => {
    const { m1, d1, m2, d2 } = get(), r = addVectors([m1, d1], [m2, d2]), p = addVectors([m1, d1]);
    for (const [k, u] of [['m1', ' N'], ['d1', '°'], ['m2', ' N'], ['d2', '°']]) el.querySelector(`#${k}-v`).textContent = get()[k] + u;
    set(l1, C, C, C + p.x * S, C - p.y * S);
    set(l2, C + p.x * S, C - p.y * S, C + r.x * S, C - r.y * S);
    set(lr, C, C, C + r.x * S, C - r.y * S);
    nums(el, [[t('lab.vectors.result'), `${fmt(r.mag)} N`], [t('lab.vectors.resDir'), `${fmt(r.angle, 1)}°`], ['x', fmt(r.x)], ['y', fmt(r.y)]]);
    goal(el, t, 'vectors', m1 === 5 && m2 === 5 && Math.abs(r.mag - 5) < 0.05);
  };
  const get = bindRanges(el, ['m1', 'd1', 'm2', 'd2'], () => draw());
  draw();
}
