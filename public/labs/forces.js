// Forces and motion: push a block on ice, wood or rubber. Friction holds it until the push wins; then a = (F - f) / m.
import { svg, range, bindRanges, fmt, goal, nums, calm } from './index.js';
import { motion } from './logic.js';

const SURF = [['ice', 0.02, '#bae6fd'], ['wood', 0.3, '#d6a46a'], ['rubber', 0.8, '#6b7280']];

export default function forces(el, { t }) {
  let mu = SURF[1][1], raf = 0;
  el.innerHTML = `<div class="lab-svg" id="pic"></div>
    <div class="lab-row">${range('F', t('lab.forces.push'), 0, 60, 1, 20)}${range('m', t('lab.forces.mass'), 1, 20, 1, 5)}</div>
    <div class="lab-row">${SURF.map(([k, m]) => `<button class="btn small ghost ${m === mu ? 'on' : ''}" data-mu="${m}">${t(`lab.forces.${k}`)}</button>`).join('')}
      <button class="btn" id="go">${t('lab.forces.go')}</button></div>
    <div class="lab-nums" id="nums" aria-live="polite"></div><p class="lab-goal" id="goal"></p>`;
  const pic = svg('svg', { viewBox: '0 0 400 150', role: 'img', 'aria-label': t('lab.forces.name') });
  const ground = svg('rect', { x: 0, y: 110, width: 400, height: 40 });
  const block = svg('g');
  block.append(svg('rect', { x: 0, y: 60, width: 60, height: 50, rx: 4, fill: 'var(--primary)' }));
  const arrow = svg('path', { fill: '#f97316' });
  pic.append(ground, block, arrow);
  el.querySelector('#pic').append(pic);
  const get = bindRanges(el, ['F', 'm'], () => draw(0));
  const draw = (x) => {
    const { F, m } = get(), r = motion(F, m, mu);
    el.querySelector('#F-v').textContent = `${F} N`;
    el.querySelector('#m-v').textContent = `${m} kg`;
    ground.setAttribute('fill', SURF.find((s) => s[1] === mu)[2]);
    block.setAttribute('transform', `translate(${20 + x} 0)`);
    const len = F * 1.5;
    arrow.setAttribute('d', len ? `M${20 + x - len - 4} 85 h${len} v-8 l12 12 -12 12 v-8 h-${len} z` : '');
    nums(el, [[t('lab.forces.friction'), `${fmt(r.friction, 1)} N`], [t('lab.forces.net'), `${fmt(r.net, 1)} N`],
      [t('lab.forces.accel'), `${fmt(r.a)} m/s²`], [t('lab.forces.speed3'), `${fmt(r.a * 3, 1)} m/s`]]);
    goal(el, t, 'forces', Math.abs(r.a - 2) < 0.05);
  };
  el.querySelectorAll('[data-mu]').forEach((b) => (b.onclick = () => {
    mu = Number(b.dataset.mu); el.querySelectorAll('[data-mu]').forEach((x) => x.classList.toggle('on', x === b)); draw(0);
  }));
  el.querySelector('#go').onclick = () => {
    cancelAnimationFrame(raf);
    const { F, m } = get(), { a } = motion(F, m, mu), t0 = performance.now();
    // 3 s of motion; 1 m on screen = 10 px, capped at the track end.
    const step = (now) => { const s = Math.min(3, (now - t0) / 1000); draw(Math.min(300, 5 * a * s * s)); if (s < 3) raf = requestAnimationFrame(step); };
    if (calm()) draw(Math.min(300, 5 * a * 9)); else raf = requestAnimationFrame(step);
  };
  draw(0);
}
