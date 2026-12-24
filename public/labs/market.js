// Supply and demand: shift the curves and find where they cross, the market equilibrium.
import { svg, range, bindRanges, fmt, goal, nums, axes } from './index.js';
import { equilibrium } from './logic.js';

export default function market(el, { t }) {
  el.innerHTML = `<div class="lab-svg" id="pic"></div>
    <div class="lab-row">${range('a', t('lab.market.demand'), 60, 140, 5, 100)}${range('c', t('lab.market.supply'), -20, 60, 5, 10)}${range('tax', t('lab.market.tax'), 0, 20, 1, 0)}</div>
    <div class="lab-nums" id="nums" aria-live="polite"></div><p class="lab-goal" id="goal"></p>`;
  const pic = svg('svg', { viewBox: '0 0 400 260', role: 'img', 'aria-label': t('lab.market.name') });
  const ax = axes(400, 260, [0, 140], [0, 70], 10); // x quantity, y price
  const dl = svg('path', { stroke: '#2563eb', 'stroke-width': 3, fill: 'none' }), sl = svg('path', { stroke: '#dc2626', 'stroke-width': 3, fill: 'none' }), dot = svg('circle', { r: 6, fill: 'currentColor' });
  const guide = svg('path', { stroke: 'currentColor', 'stroke-dasharray': '4 4', fill: 'none' });
  pic.append(ax.g, dl, sl, guide, dot);
  el.querySelector('#pic').append(pic);
  const draw = () => {
    const { a, c, tax } = get(), b = 2, d = 1, cc = c - d * tax; // a tax per unit moves supply up by the tax
    for (const k of ['a', 'c', 'tax']) el.querySelector(`#${k}-v`).textContent = get()[k];
    const e = equilibrium(a, b, cc, d);
    dl.setAttribute('d', `M${ax.X(a)} ${ax.Y(0)} L${ax.X(Math.max(0, a - 70 * b))} ${ax.Y(Math.min(70, a / b))}`);
    sl.setAttribute('d', `M${ax.X(Math.max(0, cc))} ${ax.Y(Math.max(0, -cc / d))} L${ax.X(cc + 70 * d)} ${ax.Y(70)}`);
    dot.setAttribute('cx', ax.X(e.Q)); dot.setAttribute('cy', ax.Y(e.P));
    guide.setAttribute('d', `M0 ${ax.Y(e.P)} H${ax.X(e.Q)} V${ax.Y(0)}`);
    nums(el, [[t('lab.market.price'), `Rs. ${fmt(e.P, 1)}`], [t('lab.market.qty'), fmt(e.Q, 1)], [t('lab.market.revenue'), `Rs. ${fmt(e.P * e.Q, 0)}`]]);
    goal(el, t, 'market', Math.abs(e.P - 40) < 0.5);
  };
  const get = bindRanges(el, ['a', 'c', 'tax'], () => draw());
  draw();
}
