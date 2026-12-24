// Circuit with two resistors in series or in parallel: I = V / R; the bulb glows with the power.
import { svg, range, bindRanges, fmt, goal, nums } from './index.js';
import { resistance } from './logic.js';

export default function ohm(el, { t }) {
  let par = false;
  el.innerHTML = `<div class="lab-svg" id="pic"></div>
    <div class="lab-row">${range('V', t('lab.ohm.volts'), 1.5, 12, 0.5, 6)}${range('a', 'R1', 1, 20, 1, 4)}${range('b', 'R2', 1, 20, 1, 8)}</div>
    <div class="lab-row"><button class="btn small ghost on" data-p="0">${t('lab.ohm.series')}</button><button class="btn small ghost" data-p="1">${t('lab.ohm.parallel')}</button></div>
    <div class="lab-nums" id="nums" aria-live="polite"></div><p class="lab-goal" id="goal"></p>`;
  const pic = svg('svg', { viewBox: '0 0 400 200', role: 'img', 'aria-label': t('lab.ohm.name') });
  const parts = svg('g');
  const glow = svg('circle', { cx: 340, cy: 100, r: 30, fill: '#facc15' });
  pic.append(svg('path', { d: 'M40 40 H360 V160 H40 Z', fill: 'none', stroke: 'currentColor', 'stroke-width': 3 }),
    svg('rect', { x: 28, y: 85, width: 24, height: 30, fill: 'var(--card)' }),
    svg('path', { d: 'M24 92 H56 M32 108 H48', stroke: 'currentColor', 'stroke-width': 4 }), glow,
    svg('circle', { cx: 340, cy: 100, r: 14, fill: 'var(--card)', stroke: 'currentColor', 'stroke-width': 3 }), parts);
  el.querySelector('#pic').append(pic);
  const res = (x, y, label) => {
    const g = svg('g');
    const tx = svg('text', { x: x + 25, y: y + 5, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 700 }); tx.textContent = label;
    g.append(svg('rect', { x, y: y - 10, width: 50, height: 20, rx: 3, fill: 'var(--card)', stroke: 'currentColor', 'stroke-width': 2 }), tx);
    return g;
  };
  const draw = () => {
    const { V, a, b } = get(), R = resistance(a, b, par), I = V / R, P = V * I;
    el.querySelector('#V-v').textContent = `${V} V`;
    el.querySelector('#a-v').textContent = `${a} Ω`;
    el.querySelector('#b-v').textContent = `${b} Ω`;
    parts.replaceChildren(...(par
      ? [svg('path', { d: 'M130 40 V20 H270 V40 M130 40 V60 H270 V40', fill: 'none', stroke: 'currentColor', 'stroke-width': 3 }),
        svg('rect', { x: 140, y: 34, width: 120, height: 12, fill: 'var(--card)' }), res(175, 20, 'R1'), res(175, 60, 'R2')]
      : [res(110, 40, 'R1'), res(230, 40, 'R2')]));
    glow.setAttribute('opacity', Math.min(1, P / 40));
    glow.setAttribute('r', 16 + Math.min(1, P / 40) * 18);
    nums(el, [[t('lab.ohm.total'), `${fmt(R)} Ω`], [t('lab.ohm.current'), `${fmt(I)} A`], [t('lab.ohm.power'), `${fmt(P, 1)} W`]]);
    goal(el, t, 'ohm', Math.abs(I - 1) < 0.005);
  };
  const get = bindRanges(el, ['V', 'a', 'b'], () => draw());
  el.querySelectorAll('[data-p]').forEach((btn) => (btn.onclick = () => {
    par = btn.dataset.p === '1'; el.querySelectorAll('[data-p]').forEach((x) => x.classList.toggle('on', x === btn)); draw();
  }));
  draw();
}
