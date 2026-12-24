// Ten frame: tap the boxes to put red and blue counters in; see a + b = c and find all the ways to make 10.
import { svg, goal } from './index.js';
import { bonds } from './logic.js';

export default function tenframe(el, { t }) {
  const cells = Array(10).fill(0); // 0 empty, 1 red, 2 blue
  let colour = 1;
  const found = new Set();
  el.innerHTML = `<div class="lab-row"><button class="btn small on" data-c="1">${t('lab.tenframe.red')}</button>
      <button class="btn small ghost" data-c="2">${t('lab.tenframe.blue')}</button>
      <button class="btn small ghost" id="clear">${t('lab.tenframe.clear')}</button></div>
    <div class="lab-svg narrow" id="pic"></div><p class="lab-big" id="sum" aria-live="polite"></p>
    <p class="small" id="found"></p><p class="lab-goal" id="goal"></p>`;
  const pic = svg('svg', { viewBox: '0 0 260 110', role: 'img', 'aria-label': t('lab.tenframe.name') });
  el.querySelector('#pic').append(pic);
  const draw = () => {
    pic.replaceChildren();
    cells.forEach((c, i) => {
      const x = 5 + (i % 5) * 50, y = 5 + Math.floor(i / 5) * 50;
      const box = svg('rect', { x, y, width: 50, height: 50, fill: 'var(--card)', stroke: 'currentColor', 'stroke-width': 2, style: 'cursor:pointer' });
      box.onclick = () => { cells[i] = cells[i] === colour ? 0 : colour; draw(); };
      pic.append(box);
      if (c) pic.append(svg('circle', { cx: x + 25, cy: y + 25, r: 18, fill: c === 1 ? '#ef4444' : '#3b82f6', 'pointer-events': 'none' }));
    });
    const r = cells.filter((c) => c === 1).length, b = cells.filter((c) => c === 2).length;
    el.querySelector('#sum').textContent = `${r} + ${b} = ${r + b}`;
    if (r + b === 10) found.add(r);
    el.querySelector('#found').textContent = found.size ? t('lab.tenframe.found', { list: [...found].sort((x, y) => x - y).map((a) => `${a} + ${10 - a}`).join(', ') }) : '';
    goal(el, t, 'tenframe', found.size === bonds(10).length);
  };
  el.querySelectorAll('[data-c]').forEach((b) => (b.onclick = () => {
    colour = Number(b.dataset.c);
    el.querySelectorAll('[data-c]').forEach((x) => { x.classList.toggle('on', x === b); x.classList.toggle('ghost', x !== b); });
  }));
  el.querySelector('#clear').onclick = () => { cells.fill(0); draw(); };
  draw();
}
