// Waves on a rope: change the frequency and the rope; wavelength = speed / frequency.
import { svg, range, bindRanges, fmt, goal, nums, calm } from './index.js';
import { wavelength } from './logic.js';

const ROPES = [['slow', 10], ['fast', 20]];

export default function waves(el, { t }) {
  let v = 20;
  el.innerHTML = `<div class="lab-svg" id="pic"></div>
    <div class="lab-row">${range('f', t('lab.waves.freq'), 1, 10, 0.5, 2)}${range('A', t('lab.waves.amp'), 10, 60, 5, 30)}</div>
    <div class="lab-row">${ROPES.map(([k, s]) => `<button class="btn small ghost ${s === v ? 'on' : ''}" data-v="${s}">${t(`lab.waves.${k}`)}</button>`).join('')}</div>
    <div class="lab-nums" id="nums" aria-live="polite"></div><p class="lab-goal" id="goal"></p>`;
  const pic = svg('svg', { viewBox: '0 0 400 160', role: 'img', 'aria-label': t('lab.waves.name') });
  const rope = svg('path', { fill: 'none', stroke: 'var(--primary)', 'stroke-width': 3 });
  const marks = svg('g', { fill: 'var(--soft)', 'font-size': 10 });
  for (let m = 0; m <= 20; m += 5) {
    const tx = svg('text', { x: 20 * m, y: 156, 'text-anchor': m ? (m === 20 ? 'end' : 'middle') : 'start' }); tx.textContent = `${m} m`; marks.append(tx);
  }
  pic.append(svg('line', { x1: 0, y1: 75, x2: 400, y2: 75, stroke: 'var(--line)' }), rope, marks);
  el.querySelector('#pic').append(pic);
  const show = () => {
    const { f, A } = get(), lam = wavelength(v, f);
    el.querySelector('#f-v').textContent = `${f} Hz`;
    el.querySelector('#A-v').textContent = `${A / 10} cm`;
    nums(el, [[t('lab.waves.speed'), `${v} m/s`], [t('lab.waves.lambda'), `${fmt(lam)} m`], [t('lab.waves.period'), `${fmt(1 / f)} s`]]);
    goal(el, t, 'waves', Math.abs(lam - 4) < 0.01);
  };
  const get = bindRanges(el, ['f', 'A'], () => show());
  const frame = (now) => {
    const { f, A } = get(), lam = wavelength(v, f), s = calm() ? 0 : now / 1000;
    let d = '';
    for (let x = 0; x <= 400; x += 4) d += `${x ? 'L' : 'M'}${x} ${75 - (A / 1.2) * Math.sin(2 * Math.PI * (x / 20 / lam - f * s))}`; // 20 px = 1 m
    rope.setAttribute('d', d);
    if (el.isConnected) requestAnimationFrame(frame);
  };
  el.querySelectorAll('[data-v]').forEach((b) => (b.onclick = () => { v = Number(b.dataset.v); el.querySelectorAll('[data-v]').forEach((x) => x.classList.toggle('on', x === b)); show(); }));
  show();
  frame(performance.now());
}
