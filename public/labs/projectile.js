// Projectiles: launch a ball at a speed and angle; see its path, range and top height (no air resistance).
import { svg, range, bindRanges, fmt, goal, nums } from './index.js';
import { projectile, G } from './logic.js';

export default function projectileLab(el, { t }) {
  el.innerHTML = `<div class="lab-svg" id="pic"></div>
    <div class="lab-row">${range('v', t('lab.projectile.speed'), 5, 30, 1, 20)}${range('a', t('lab.projectile.angle'), 5, 85, 1, 30)}</div>
    <div class="lab-nums" id="nums" aria-live="polite"></div><p class="lab-goal" id="goal"></p>`;
  const K = 4, H0 = 190; // 1 m = 4 px
  const pic = svg('svg', { viewBox: '0 0 400 200', role: 'img', 'aria-label': t('lab.projectile.name') });
  const path = svg('path', { fill: 'none', stroke: 'var(--primary)', 'stroke-width': 3 }), target = svg('rect', { x: 50 * K - 6, y: H0 - 8, width: 12, height: 8, fill: '#dc2626' });
  pic.append(svg('line', { x1: 0, x2: 400, y1: H0, y2: H0, stroke: 'currentColor', 'stroke-width': 2 }), target, path);
  for (let m = 0; m <= 90; m += 10) { const tx = svg('text', { x: m * K + 2, y: 199, 'font-size': 9, fill: 'var(--soft)' }); tx.textContent = m; pic.append(tx); }
  el.querySelector('#pic').append(pic);
  const draw = () => {
    const { v, a } = get(), p = projectile(v, a), r = (a * Math.PI) / 180;
    el.querySelector('#v-v').textContent = `${v} m/s`; el.querySelector('#a-v').textContent = `${a}°`;
    let d = '';
    for (let i = 0; i <= 60; i++) { const s = (p.T * i) / 60, x = v * Math.cos(r) * s, y = v * Math.sin(r) * s - (G * s * s) / 2; d += `${i ? 'L' : 'M'}${(x * K).toFixed(1)} ${(H0 - y * K).toFixed(1)}`; }
    path.setAttribute('d', d);
    nums(el, [[t('lab.projectile.range'), `${fmt(p.range, 1)} m`], [t('lab.projectile.height'), `${fmt(p.H, 1)} m`], [t('lab.projectile.time'), `${fmt(p.T)} s`]]);
    goal(el, t, 'projectile', Math.abs(p.range - 50) <= 1);
  };
  const get = bindRanges(el, ['v', 'a'], () => draw());
  draw();
}
