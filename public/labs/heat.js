// Heating curve of 1 kg of ice from -20 C: add heat and watch it warm, melt (flat), warm, boil (flat), then steam.
import { svg, range, bindRanges, fmt, goal, nums } from './index.js';
import { heatWater } from './logic.js';

const QMAX = 3300, X = (q) => 40 + (q / QMAX) * 350, Y = (c) => 180 - ((c + 20) / 160) * 160;

export default function heat(el, { t }) {
  el.innerHTML = `<div class="lab-svg" id="pic"></div>
    <div class="lab-row">${range('Q', t('lab.heat.added'), 0, QMAX, 2, 0)}</div>
    <div class="lab-nums" id="nums" aria-live="polite"></div><p class="lab-goal" id="goal"></p>`;
  const pic = svg('svg', { viewBox: '0 0 400 200', role: 'img', 'aria-label': t('lab.heat.name') });
  let d = '';
  for (let q = 0; q <= QMAX; q += 10) d += `${q ? 'L' : 'M'}${X(q)} ${Y(heatWater(q).t)}`;
  const lbl = (x, y, s, a = 'end') => { const e = svg('text', { x, y, 'text-anchor': a, 'font-size': 10, fill: 'var(--soft)' }); e.textContent = s; return e; };
  const dot = svg('circle', { r: 6, fill: '#dc2626' });
  pic.append(svg('path', { d: `M40 10 V180 H392`, fill: 'none', stroke: 'currentColor' }),
    ...[-20, 0, 100, 140].map((c) => lbl(36, Y(c) + 3, `${c}°C`)), lbl(392, 196, 'kJ'),
    svg('path', { d, fill: 'none', stroke: 'var(--primary)', 'stroke-width': 3 }), dot);
  el.querySelector('#pic').append(pic);
  const draw = () => {
    const { Q } = get(), r = heatWater(Q);
    el.querySelector('#Q-v').textContent = `${Q} kJ`;
    dot.setAttribute('cx', X(Q)); dot.setAttribute('cy', Y(r.t));
    nums(el, [[t('lab.heat.temp'), `${fmt(r.t, 1)} °C`], [t('lab.heat.state'), t(`lab.heat.${r.state}`)]]);
    goal(el, t, 'heat', Q >= 376 && Q <= 380);
  };
  const get = bindRanges(el, ['Q'], () => draw());
  draw();
}
