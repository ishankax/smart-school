// Probability by experiment: roll two dice many times and compare how often each total comes up with the theory.
import { svg, fmt, goal, nums } from './index.js';
import { twoDice } from './logic.js';

export default function probability(el, { t }) {
  const count = Array(13).fill(0);
  let rolls = 0;
  el.innerHTML = `<div class="lab-svg" id="pic"></div>
    <div class="lab-row">${[1, 10, 100, 1000].map((n) => `<button class="btn" data-n="${n}">${t('lab.probability.roll', { n })}</button>`).join('')}
      <button class="btn ghost" id="clear">${t('lab.probability.clear')}</button></div>
    <div class="lab-nums" id="nums" aria-live="polite"></div><p class="lab-goal" id="goal"></p>`;
  const pic = svg('svg', { viewBox: '0 0 400 200', role: 'img', 'aria-label': t('lab.probability.name') });
  const bars = svg('g');
  pic.append(bars);
  el.querySelector('#pic').append(pic);
  const draw = (last) => {
    bars.replaceChildren();
    for (let s = 2; s <= 12; s++) {
      const x = 15 + (s - 2) * 35, f = rolls ? count[s] / rolls : 0, h = f * 900, th = twoDice(s) * 900;
      const lbl = svg('text', { x: x + 14, y: 196, 'text-anchor': 'middle', 'font-size': 12 }); lbl.textContent = s;
      bars.append(svg('rect', { x, y: 180 - h, width: 28, height: h, fill: 'var(--primary)' }),
        svg('line', { x1: x - 2, x2: x + 30, y1: 180 - th, y2: 180 - th, stroke: '#dc2626', 'stroke-width': 2 }), lbl);
    }
    const sevens = rolls ? count[7] / rolls : 0;
    nums(el, [[t('lab.probability.rolls'), rolls], ...(last ? [[t('lab.probability.last'), last]] : []),
      [t('lab.probability.seven'), `${fmt(sevens * 100, 1)}%`], [t('lab.probability.theory'), `${fmt((6 / 36) * 100, 1)}%`]]);
    goal(el, t, 'probability', rolls >= 1000);
  };
  el.querySelectorAll('[data-n]').forEach((b) => (b.onclick = () => {
    let last;
    for (let i = 0; i < Number(b.dataset.n); i++) { const a = 1 + Math.floor(Math.random() * 6), c = 1 + Math.floor(Math.random() * 6); count[a + c]++; last = `${a} + ${c} = ${a + c}`; }
    rolls += Number(b.dataset.n); draw(b.dataset.n === '1' ? last : '');
  }));
  el.querySelector('#clear').onclick = () => { count.fill(0); rolls = 0; draw(); };
  draw();
}
