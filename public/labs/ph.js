// Acids and bases: test everyday substances with litmus, phenolphthalein or universal indicator and place them on the pH scale.
import { svg, goal, nums } from './index.js';
import { indicator } from './logic.js';

const SUBS = [['hcl', 1], ['lemon', 2.2], ['vinegar', 2.9], ['milk', 6.6], ['water', 7], ['soda', 8.4], ['soap', 10], ['ammonia', 11.5], ['naoh', 13.5]];
const COL = { red: '#dc2626', blue: '#2563eb', purple: '#7c3aed', clear: '#f1f5f9', pink: '#ec4899', orange: '#f97316', yellow: '#facc15', green: '#16a34a', violet: '#6d28d9' };

export default function ph(el, { t }) {
  let s = SUBS[1], ind = 'litmus';
  el.innerHTML = `<div class="lab-svg" id="pic"></div>
    <div class="lab-row">${SUBS.map(([k], i) => `<button class="btn small ghost" data-s="${i}">${t(`lab.ph.${k}`)}</button>`).join('')}</div>
    <div class="lab-row">${['litmus', 'phenol', 'universal'].map((k) => `<button class="btn small ghost" data-i="${k}">${t(`lab.ph.${k}`)}</button>`).join('')}</div>
    <div class="lab-nums" id="nums" aria-live="polite"></div><p class="lab-goal" id="goal"></p>`;
  const pic = svg('svg', { viewBox: '0 0 400 170', role: 'img', 'aria-label': t('lab.ph.name') });
  const liquid = svg('path', { d: 'M60 70 V130 a20 20 0 0 0 40 0 V70 Z' });
  const mark = svg('path', { fill: 'currentColor' });
  pic.append(liquid, svg('path', { d: 'M56 20 V130 a24 24 0 0 0 48 0 V20', fill: 'none', stroke: 'currentColor', 'stroke-width': 3 }), mark);
  for (let p = 0; p <= 14; p++) {
    pic.append(svg('rect', { x: 140 + p * 17, y: 60, width: 17, height: 24, fill: COL[indicator('universal', p + 0.5)] }));
    const n = svg('text', { x: 148 + p * 17, y: 100, 'text-anchor': 'middle', 'font-size': 10 }); n.textContent = p; pic.append(n);
  }
  el.querySelector('#pic').append(pic);
  const draw = () => {
    const c = indicator(ind, s[1]);
    liquid.setAttribute('fill', COL[c]);
    mark.setAttribute('d', `M${140 + s[1] * 17} 56 l-7 -12 h14 z`);
    el.querySelectorAll('[data-s]').forEach((b) => b.classList.toggle('on', SUBS[b.dataset.s] === s));
    el.querySelectorAll('[data-i]').forEach((b) => b.classList.toggle('on', b.dataset.i === ind));
    nums(el, [['pH', s[1]], [t('lab.ph.colour'), t(`lab.ph.c.${c}`)], [t('lab.ph.kind'), t(s[1] < 7 ? 'lab.ph.acid' : s[1] > 7 ? 'lab.ph.base' : 'lab.ph.neutral')]]);
    goal(el, t, 'ph', ind === 'phenol' && c === 'pink');
  };
  el.querySelectorAll('[data-s]').forEach((b) => (b.onclick = () => { s = SUBS[b.dataset.s]; draw(); }));
  el.querySelectorAll('[data-i]').forEach((b) => (b.onclick = () => { ind = b.dataset.i; draw(); }));
  draw();
}
