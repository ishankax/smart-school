// Rates of reaction: hotter particles move faster and more of them collide hard enough; more concentrated means more collisions.
import { svg, range, bindRanges, fmt, goal, nums, calm } from './index.js';
import { rateRel } from './logic.js';

export default function rates(el, { t }) {
  let done = 0, last = performance.now();
  el.innerHTML = `<div class="lab-svg" id="pic"></div>
    <div class="lab-row">${range('T', t('lab.rates.temp'), 10, 60, 1, 20)}${range('c', t('lab.rates.conc'), 0.5, 3, 0.1, 1)}</div>
    <div class="lab-row"><button class="btn ghost" id="again">${t('lab.rates.again')}</button></div>
    <div class="lab-nums" id="nums" aria-live="polite"></div><p class="lab-goal" id="goal"></p>`;
  const pic = svg('svg', { viewBox: '0 0 400 180', role: 'img', 'aria-label': t('lab.rates.name') });
  const bar = svg('rect', { x: 300, width: 40, fill: '#16a34a' });
  const box = svg('g');
  const dots = Array.from({ length: 36 }, () => ({ x: Math.random() * 250, y: Math.random() * 140, a: Math.random() * 6.28, el: svg('circle', { r: 4, fill: '#2563eb' }) }));
  box.append(...dots.map((d) => d.el));
  const lbl = svg('text', { x: 320, y: 176, 'text-anchor': 'middle', 'font-size': 11 }); lbl.textContent = t('lab.rates.product');
  pic.append(svg('rect', { x: 10, y: 10, width: 270, height: 160, fill: 'none', stroke: 'currentColor', 'stroke-width': 2 }), box,
    svg('rect', { x: 300, y: 20, width: 40, height: 140, fill: 'none', stroke: 'currentColor' }), bar, lbl);
  el.querySelector('#pic').append(pic);
  const show = () => {
    const { T, c } = get(), r = rateRel(T, c);
    el.querySelector('#T-v').textContent = `${T} °C`;
    el.querySelector('#c-v').textContent = `${fmt(c, 1)} mol/dm³`;
    nums(el, [[t('lab.rates.faster'), `${fmt(r, 1)} ×`], [t('lab.rates.time'), `${fmt(20 / r, 1)} s`]]);
    goal(el, t, 'rates', Math.abs(r - 4) <= 0.2);
  };
  const get = bindRanges(el, ['T', 'c'], () => { done = 0; show(); });
  const frame = (now) => {
    const { T, c } = get(), r = rateRel(T, c), dt = Math.min(0.1, (now - last) / 1000), sp = calm() ? 0 : 40 * Math.sqrt((T + 273) / 293);
    last = now;
    done = Math.min(1, done + dt * r * 0.05); // 20 s to finish at the start values
    bar.setAttribute('y', 160 - 140 * done); bar.setAttribute('height', 140 * done);
    const shown = Math.round(12 * c);
    dots.forEach((d, i) => {
      d.el.setAttribute('visibility', i < shown ? 'visible' : 'hidden');
      d.x += Math.cos(d.a) * sp * dt; d.y += Math.sin(d.a) * sp * dt;
      if (d.x < 0 || d.x > 255) d.a = Math.PI - d.a;
      if (d.y < 0 || d.y > 145) d.a = -d.a;
      d.x = Math.max(0, Math.min(255, d.x)); d.y = Math.max(0, Math.min(145, d.y));
      d.el.setAttribute('cx', 18 + d.x); d.el.setAttribute('cy', 18 + d.y);
    });
    if (el.isConnected) requestAnimationFrame(frame);
  };
  el.querySelector('#again').onclick = () => { done = 0; };
  show();
  requestAnimationFrame(frame);
}
