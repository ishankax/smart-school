// Pictogram and bar chart: count favourite fruits with + and -, see the same numbers as pictures and as bars.
import { svg, goal } from './index.js';
import { mostOf } from './logic.js';

const FRUIT = [['mango', '#f59e0b'], ['banana', '#facc15'], ['papaya', '#fb923c'], ['rambutan', '#ef4444']];

export default function pictogram(el, { t }) {
  const n = [3, 5, 2, 4];
  let asked = false;
  el.innerHTML = `<div id="rows"></div><div class="lab-svg" id="pic"></div>
    <p class="small soft">${t('lab.pictogram.ask')}</p><div class="lab-row" id="pick"></div>
    <p class="lab-say" id="say" aria-live="polite"></p><p class="lab-goal" id="goal"></p>`;
  const pic = svg('svg', { viewBox: '0 0 300 150', role: 'img', 'aria-label': t('lab.pictogram.bars') });
  el.querySelector('#pic').append(pic);
  const draw = () => {
    el.querySelector('#rows').innerHTML = FRUIT.map(([k, c], i) => `<div class="lab-row" style="align-items:center;gap:6px">
      <b style="min-width:90px">${t(`lab.pictogram.${k}`)}</b>
      <button class="btn small ghost" data-i="${i}" data-d="-1" aria-label="${t(`lab.pictogram.${k}`)} -1">-</button>
      <button class="btn small" data-i="${i}" data-d="1" aria-label="${t(`lab.pictogram.${k}`)} +1">+</button>
      <span aria-label="${n[i]}">${`<svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8" fill="${c}"/></svg>`.repeat(n[i])}</span><b>${n[i]}</b></div>`).join('');
    el.querySelectorAll('[data-i]').forEach((b) => (b.onclick = () => { const i = Number(b.dataset.i); n[i] = Math.max(0, Math.min(10, n[i] + Number(b.dataset.d))); draw(); }));
    pic.replaceChildren();
    FRUIT.forEach(([, c], i) => {
      const h = n[i] * 12;
      pic.append(svg('rect', { x: 30 + i * 65, y: 135 - h, width: 40, height: h, fill: c }));
      const tx = svg('text', { x: 50 + i * 65, y: 130 - h, 'text-anchor': 'middle', 'font-size': 12, fill: 'currentColor' }); tx.textContent = n[i]; pic.append(tx);
    });
    pic.append(svg('line', { x1: 20, y1: 135, x2: 290, y2: 135, stroke: 'currentColor' }));
    el.querySelector('#pick').innerHTML = FRUIT.map(([k], i) => `<button class="btn small ghost" data-p="${i}">${t(`lab.pictogram.${k}`)}</button>`).join('')
      + `<button class="btn small ghost" data-p="-1">${t('lab.pictogram.tie')}</button>`;
    el.querySelectorAll('[data-p]').forEach((b) => (b.onclick = () => {
      const ok = Number(b.dataset.p) === mostOf(n);
      el.querySelector('#say').textContent = ok ? t('lab.pictogram.yes') : t('lab.pictogram.no');
      if (ok) asked = true;
      goal(el, t, 'pictogram', asked);
    }));
    goal(el, t, 'pictogram', asked);
  };
  draw();
}
