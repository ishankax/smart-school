// Mixing colours: tap two paint pots to mix them in the bowl. Red, yellow and blue make the other colours.
import { svg, goal } from './index.js';

const PAINT = { red: '#dc2626', yellow: '#facc15', blue: '#2563eb', white: '#ffffff' };
// Sorted pair -> [result key, colour].
const MIX = { 'red+yellow': ['orange', '#f97316'], 'blue+yellow': ['green', '#16a34a'], 'blue+red': ['purple', '#7e22ce'],
  'red+white': ['pink', '#f9a8d4'], 'blue+white': ['lightblue', '#93c5fd'], 'white+yellow': ['cream', '#fef08a'] };

export default function colours(el, { t }) {
  let picked = [];
  const made = new Set();
  el.innerHTML = `<div class="lab-row" style="justify-content:center">${Object.keys(PAINT).map((k) => `<button class="btn ghost" data-p="${k}" style="border-width:3px">
    <span style="display:inline-block;width:28px;height:28px;border-radius:50%;background:${PAINT[k]};border:2px solid #9ca3af;vertical-align:middle"></span> ${t(`lab.colours.${k}`)}</button>`).join('')}</div>
    <div class="lab-svg narrow" id="pic"></div><p class="lab-big" id="res" aria-live="polite"></p>
    <div class="lab-row"><button class="btn ghost" id="clear">${t('lab.colours.clear')}</button></div><p class="small soft" id="made"></p><p class="lab-goal" id="goal"></p>`;
  const bowl = svg('path', { d: 'M30 60 Q100 170 170 60 Z', fill: '#f3f4f6', stroke: '#6b7280', 'stroke-width': 4 });
  const pic = svg('svg', { viewBox: '0 0 200 140', role: 'img', 'aria-label': t('lab.colours.bowl') });
  pic.append(bowl);
  el.querySelector('#pic').append(pic);
  const q = (s) => el.querySelector(s);
  const show = () => {
    const key = [...picked].sort().join('+');
    const mix = picked.length === 2 ? MIX[key] : null;
    const col = picked.length === 1 ? PAINT[picked[0]] : mix ? mix[1] : picked.length ? '#78350f' : '#f3f4f6';
    bowl.setAttribute('fill', col);
    q('#res').textContent = mix ? t('lab.colours.makes', { a: t(`lab.colours.${picked[0]}`), b: t(`lab.colours.${picked[1]}`), c: t(`lab.colours.${mix[0]}`) })
      : picked.length > 2 ? t('lab.colours.brown') : picked.length === 2 ? t('lab.colours.same') : '';
    if (mix) made.add(mix[0]);
    q('#made').textContent = made.size ? t('lab.colours.found', { list: [...made].map((m) => t(`lab.colours.${m}`)).join(', ') }) : '';
    goal(el, t, 'colours', ['orange', 'green', 'purple'].every((c) => made.has(c)));
  };
  el.querySelectorAll('[data-p]').forEach((b) => (b.onclick = () => { if (picked.length >= 3) picked = []; if (!picked.includes(b.dataset.p)) picked.push(b.dataset.p); show(); }));
  q('#clear').onclick = () => { picked = []; show(); };
  show();
}
