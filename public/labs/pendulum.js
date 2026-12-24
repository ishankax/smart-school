// Pendulum: change the string length and the planet; the period T = 2 pi sqrt(L / g) does not depend on the mass.
import { svg, range, bindRanges, fmt, goal, nums, calm } from './index.js';
import { period } from './logic.js';

const PLANETS = [['earth', 9.8], ['moon', 1.6], ['jupiter', 24.8]];

export default function pendulum(el, { t }) {
  let g = 9.8, t0 = performance.now(), raf = 0;
  el.innerHTML = `<div class="lab-svg narrow" id="pic"></div>
    <div class="lab-row">${range('L', t('lab.pendulum.length'), 0.1, 2, 0.01, 0.5)}</div>
    <div class="lab-row">${PLANETS.map(([k, v]) => `<button class="btn small ghost ${v === g ? 'on' : ''}" data-g="${v}">${t(`lab.pendulum.${k}`)}</button>`).join('')}</div>
    <div class="lab-nums" id="nums" aria-live="polite"></div><p class="lab-goal" id="goal"></p>`;
  const pic = svg('svg', { viewBox: '0 0 240 240', role: 'img', 'aria-label': t('lab.pendulum.name') });
  const arm = svg('g');
  const line = svg('line', { x1: 120, y1: 10, x2: 120, y2: 100, stroke: 'currentColor', 'stroke-width': 2 });
  const bob = svg('circle', { cx: 120, cy: 100, r: 12, fill: 'var(--primary)' });
  arm.append(line, bob);
  pic.append(svg('rect', { x: 60, y: 4, width: 120, height: 6, fill: 'currentColor' }), arm);
  el.querySelector('#pic').append(pic);
  const get = bindRanges(el, ['L'], () => show());
  const show = () => {
    const { L } = get(), T = period(L, g);
    el.querySelector('#L-v').textContent = `${fmt(L)} m`;
    line.setAttribute('y2', 10 + L * 105); bob.setAttribute('cy', 10 + L * 105);
    nums(el, [[t('lab.pendulum.period'), `${fmt(T)} s`], [t('lab.pendulum.perMin'), fmt(60 / T, 1)]]);
    goal(el, t, 'pendulum', g === 9.8 && Math.abs(T - 2) < 0.02);
    return T;
  };
  const swing = (now) => {
    const T = show(), ang = calm() ? 0 : 25 * Math.cos((2 * Math.PI * (now - t0)) / 1000 / T);
    arm.setAttribute('transform', `rotate(${ang} 120 10)`);
    if (el.isConnected) raf = requestAnimationFrame(swing); // stops once the lab leaves the page
  };
  el.querySelectorAll('[data-g]').forEach((b) => (b.onclick = () => {
    g = Number(b.dataset.g); el.querySelectorAll('[data-g]').forEach((x) => x.classList.toggle('on', x === b)); t0 = performance.now();
  }));
  swing(performance.now());
}
