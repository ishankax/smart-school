// Place value: build a number with hundred squares, ten rods and one cubes; make the target number.
import { svg, goal } from './index.js';
import { placeValue } from './logic.js';

export default function placevalue(el, { t }) {
  const n = [0, 0, 0]; // hundreds, tens, ones
  let target = 0;
  const kinds = ['h', 't', 'o'];
  el.innerHTML = `<p class="lab-big" id="tgt"></p><div class="lab-svg" id="pic"></div>
    <div class="lab-row">${kinds.map((k, i) => `<span class="lab-row" style="gap:4px"><b>${t(`lab.placevalue.${k}`)}</b>
      <button class="btn small ghost" data-k="${i}" data-d="-1" aria-label="${t(`lab.placevalue.${k}`)} -1">-</button>
      <button class="btn small" data-k="${i}" data-d="1" aria-label="${t(`lab.placevalue.${k}`)} +1">+</button></span>`).join('')}</div>
    <p class="lab-big" id="num" aria-live="polite"></p>
    <div class="lab-row"><button class="btn ghost" id="new">${t('lab.placevalue.next')}</button></div><p class="lab-goal" id="goal"></p>`;
  const pic = svg('svg', { viewBox: '0 0 420 120', role: 'img', 'aria-label': t('lab.placevalue.name') });
  el.querySelector('#pic').append(pic);
  const draw = () => {
    pic.replaceChildren();
    let x = 4;
    for (let i = 0; i < n[0]; i++, x += 46) pic.append(svg('rect', { x, y: 4, width: 42, height: 42, fill: '#60a5fa', stroke: '#1e3a8a' }));
    x = 4;
    for (let i = 0; i < n[1]; i++, x += 14) pic.append(svg('rect', { x, y: 54, width: 10, height: 42, fill: '#34d399', stroke: '#065f46' }));
    x = 4;
    for (let i = 0; i < n[2]; i++, x += 14) pic.append(svg('rect', { x, y: 104, width: 10, height: 10, fill: '#fbbf24', stroke: '#92400e' }));
    const v = n[0] * 100 + n[1] * 10 + n[2];
    const [h, tt, o] = placeValue(target);
    el.querySelector('#num').textContent = `${n[0]} × 100 + ${n[1]} × 10 + ${n[2]} = ${v}`;
    goal(el, t, 'placevalue', n[0] === h && n[1] === tt && n[2] === o);
  };
  const fresh = () => {
    target = 11 + Math.floor(Math.random() * 589);
    el.querySelector('#tgt').textContent = t('lab.placevalue.make', { n: target });
    n.fill(0); draw();
  };
  el.querySelectorAll('[data-k]').forEach((b) => (b.onclick = () => {
    const k = Number(b.dataset.k);
    n[k] = Math.max(0, Math.min(9, n[k] + Number(b.dataset.d)));
    draw();
  }));
  el.querySelector('#new').onclick = fresh;
  fresh();
}
