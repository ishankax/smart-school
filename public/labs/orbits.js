// Orbits: a satellite in a circular orbit; higher orbits are slower and take longer. v = sqrt(GM / r).
import { svg, range, bindRanges, fmt, goal, nums, calm } from './index.js';
import { orbit } from './logic.js';

const BODIES = [['earth', 5.97e24, 6371e3, '#2563eb'], ['moon', 7.35e22, 1737e3, '#9ca3af'], ['mars', 6.42e23, 3390e3, '#dc2626']];

export default function orbits(el, { t }) {
  let body = BODIES[0], ang = 0, last = performance.now();
  el.innerHTML = `<div class="lab-row">${BODIES.map(([k], i) => `<button class="btn small ghost" data-b="${i}">${t(`lab.pendulum.${k}`)}</button>`).join('')}</div>
    <div class="lab-svg narrow" id="pic"></div>
    <div class="lab-row">${range('h', t('lab.orbits.height'), 200, 40000, 100, 400)}</div>
    <div class="lab-nums" id="nums" aria-live="polite"></div><p class="lab-goal" id="goal"></p>`;
  const pic = svg('svg', { viewBox: '0 0 260 260', role: 'img', 'aria-label': t('lab.orbits.name') });
  const planet = svg('circle', { cx: 130, cy: 130 }), ring = svg('circle', { cx: 130, cy: 130, fill: 'none', stroke: 'var(--line)', 'stroke-dasharray': '4 4' }), sat = svg('circle', { r: 5, fill: '#f97316' });
  pic.append(planet, ring, sat);
  el.querySelector('#pic').append(pic);
  const scale = () => 120 / (body[2] + 40000e3); // fits the highest orbit
  const show = () => {
    const { h } = get(), r = body[2] + h * 1e3, o = orbit(body[1], r);
    el.querySelector('#h-v').textContent = `${h} km`;
    el.querySelectorAll('[data-b]').forEach((b) => b.classList.toggle('on', BODIES[b.dataset.b] === body));
    planet.setAttribute('r', Math.max(4, body[2] * scale())); planet.setAttribute('fill', body[3]);
    ring.setAttribute('r', r * scale());
    nums(el, [[t('lab.orbits.speed'), `${fmt(o.v / 1000, 2)} km/s`], [t('lab.orbits.period'), o.T < 86400 * 2 ? `${fmt(o.T / 3600, 2)} h` : `${fmt(o.T / 86400, 1)} d`]]);
    goal(el, t, 'orbits', body === BODIES[0] && Math.abs(o.T / 3600 - 23.93) < 0.15);
    return { r, o };
  };
  const get = bindRanges(el, ['h'], () => show());
  const frame = (now) => {
    const { r, o } = show(), dt = (now - last) / 1000; last = now;
    if (!calm()) ang += (dt * 2 * Math.PI) / Math.max(1, (o.T / 5400) * 4); // a 90-minute orbit takes 4 s on screen
    sat.setAttribute('cx', 130 + r * scale() * Math.cos(ang)); sat.setAttribute('cy', 130 - r * scale() * Math.sin(ang));
    if (el.isConnected) requestAnimationFrame(frame);
  };
  el.querySelectorAll('[data-b]').forEach((b) => (b.onclick = () => { body = BODIES[b.dataset.b]; show(); }));
  show();
  requestAnimationFrame(frame);
}
