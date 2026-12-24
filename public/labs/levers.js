// Lever: a load hangs on the left; choose the effort and where it hangs. Level when load x distance = effort x distance.
import { svg, range, bindRanges, fmt, goal, nums } from './index.js';
import { turning } from './logic.js';

const PX = 45; // 1 m

export default function levers(el, { t }) {
  let load, d1;
  const fresh = () => { load = 10 * (2 + Math.floor(Math.random() * 7)); d1 = 1 + Math.floor(Math.random() * 5) / 2; };
  fresh();
  el.innerHTML = `<div class="lab-svg" id="pic"></div>
    <div class="lab-row">${range('E', t('lab.levers.effort'), 5, 100, 5, 20)}${range('d', t('lab.levers.dist'), 0.5, 4, 0.25, 2)}</div>
    <div class="lab-row"><button class="btn ghost" id="new">${t('lab.levers.new')}</button></div>
    <div class="lab-nums" id="nums" aria-live="polite"></div><p class="lab-goal" id="goal"></p>`;
  const pic = svg('svg', { viewBox: '0 0 400 200', role: 'img', 'aria-label': t('lab.levers.name') });
  const beam = svg('g');
  pic.append(svg('path', { d: 'M200 90 L180 150 H220 Z', fill: 'var(--muted)', stroke: 'currentColor', 'stroke-width': 3 }), beam);
  el.querySelector('#pic').append(pic);
  const weight = (x, n, color) => {
    const g = svg('g'), tx = svg('text', { x, y: 132, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 700, fill: '#fff' });
    tx.textContent = `${n} N`;
    g.append(svg('line', { x1: x, y1: 90, x2: x, y2: 112, stroke: 'currentColor' }), svg('rect', { x: x - 20, y: 112, width: 40, height: 30, rx: 4, fill: color }), tx);
    return g;
  };
  const draw = () => {
    const { E, d } = get(), turn = turning(load, d1, E, d);
    el.querySelector('#E-v').textContent = `${E} N`;
    el.querySelector('#d-v').textContent = `${d} m`;
    beam.replaceChildren(svg('rect', { x: 10, y: 84, width: 380, height: 10, rx: 5, fill: 'var(--primary)' }),
      weight(200 - d1 * PX, load, '#a16207'), weight(200 + d * PX, E, '#4f46e5'), svg('circle', { cx: 200, cy: 89, r: 5, fill: 'currentColor' }));
    beam.setAttribute('transform', `rotate(${Math.max(-12, Math.min(12, turn / 10))} 200 89)`);
    nums(el, [[t('lab.levers.left'), `${fmt(load * d1, 1)} N·m`], [t('lab.levers.right'), `${fmt(E * d, 1)} N·m`],
      [t('lab.levers.state'), t(turn === 0 ? 'lab.levers.level' : turn < 0 ? 'lab.levers.leftDown' : 'lab.levers.rightDown')]]);
    goal(el, t, 'levers', turn === 0);
  };
  const get = bindRanges(el, ['E', 'd'], () => draw());
  el.querySelector('#new').onclick = () => { fresh(); draw(); };
  draw();
}
