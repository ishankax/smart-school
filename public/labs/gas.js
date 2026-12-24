// Gas laws: 1 mol of gas in a cylinder. Change the temperature and volume; pressure follows PV = nRT.
import { svg, range, bindRanges, fmt, goal, nums, calm } from './index.js';
import { pressure } from './logic.js';

export default function gas(el, { t }) {
  el.innerHTML = `<div class="lab-svg" id="pic"></div>
    <div class="lab-row">${range('T', t('lab.gas.temp'), 100, 600, 10, 300)}${range('V', t('lab.gas.vol'), 1, 10, 0.1, 5)}</div>
    <div class="lab-nums" id="nums" aria-live="polite"></div><p class="lab-goal" id="goal"></p>`;
  const pic = svg('svg', { viewBox: '0 0 400 180', role: 'img', 'aria-label': t('lab.gas.name') });
  const piston = svg('rect', { y: 20, width: 14, height: 140, fill: 'var(--primary)' });
  const dots = Array.from({ length: 24 }, () => ({ x: Math.random(), y: Math.random(), dx: Math.random() - 0.5, dy: Math.random() - 0.5, el: svg('circle', { r: 5, fill: '#f97316' }) }));
  pic.append(svg('path', { d: 'M380 20 H20 V160 H380', fill: 'none', stroke: 'currentColor', 'stroke-width': 3 }), piston, ...dots.map((d) => d.el));
  el.querySelector('#pic').append(pic);
  const show = () => {
    const { T, V } = get(), P = pressure(T, V);
    el.querySelector('#T-v').textContent = `${T} K (${T - 273} °C)`;
    el.querySelector('#V-v').textContent = `${fmt(V, 1)} L`;
    piston.setAttribute('x', 50 + V * 34);
    nums(el, [[t('lab.gas.pressure'), `${fmt(P, 0)} kPa`], ['PV', `${fmt(P * V, 0)} kPa·L`], ['P/T', fmt(P / T, 3)]]);
    goal(el, t, 'gas', Math.abs(P - 1000) <= 10);
  };
  const get = bindRanges(el, ['T', 'V'], show);
  const frame = () => {
    const { T, V } = get(), w = 30 + V * 34, sp = calm() ? 0 : 0.004 * Math.sqrt(T / 300);
    for (const d of dots) {
      d.x += d.dx * sp * (340 / w); d.y += d.dy * sp;
      if (d.x < 0 || d.x > 1) { d.dx *= -1; d.x = Math.max(0, Math.min(1, d.x)); }
      if (d.y < 0 || d.y > 1) { d.dy *= -1; d.y = Math.max(0, Math.min(1, d.y)); }
      d.el.setAttribute('cx', 28 + d.x * (w - 16)); d.el.setAttribute('cy', 28 + d.y * 124);
    }
    if (el.isConnected) requestAnimationFrame(frame);
  };
  show();
  requestAnimationFrame(frame);
}
