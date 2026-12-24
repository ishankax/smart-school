// Short to long: tap the pencils from the shortest to the longest.
import { svg, goal } from './index.js';

const COL = ['#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7'];

export default function lengths(el, { t }) {
  let len = [], next = 0, rounds = 0;
  el.innerHTML = `<p class="small soft">${t('lab.lengths.ask')}</p><div class="lab-svg" id="pic"></div>
    <div class="lab-row"><button class="btn ghost" id="new">${t('lab.lengths.new')}</button></div>
    <p class="lab-say" id="say" aria-live="polite"></p><p class="lab-goal" id="goal"></p>`;
  const pic = svg('svg', { viewBox: '0 0 320 200', role: 'img', 'aria-label': t('lab.lengths.name') });
  el.querySelector('#pic').append(pic);
  const order = () => [...len.keys()].sort((a, b) => len[a] - len[b]);
  const draw = () => {
    pic.replaceChildren();
    const o = order();
    len.forEach((L, i) => {
      const done = o.indexOf(i) < next, y = 15 + i * 37;
      const g = svg('g', { style: 'cursor:pointer', role: 'button', tabindex: 0, 'aria-label': t('lab.lengths.pencil', { n: i + 1 }) });
      g.append(svg('rect', { x: 10, y, width: L, height: 22, rx: 4, fill: COL[i], opacity: done ? 0.35 : 1 }),
        svg('path', { d: `M${10 + L} ${y} l18 11 l-18 11 z`, fill: '#fcd34d' }));
      if (done) { const s = svg('text', { x: 20, y: y + 16, 'font-size': 13, 'font-weight': 700, fill: '#fff' }); s.textContent = o.indexOf(i) + 1; g.append(s); }
      g.onclick = () => tap(i);
      g.onkeydown = (e) => e.key === 'Enter' && tap(i);
      pic.append(g);
    });
  };
  const tap = (i) => {
    const o = order();
    if (o.indexOf(i) < next) return;
    if (i !== o[next]) { el.querySelector('#say').textContent = t('lab.lengths.no'); return; }
    next++;
    el.querySelector('#say').textContent = next === len.length ? t('lab.lengths.done') : t('lab.lengths.yes');
    if (next === len.length) { rounds++; goal(el, t, 'lengths', rounds >= 3); }
    draw();
  };
  const fresh = () => {
    const pool = [60, 95, 130, 165, 200, 235, 270].sort(() => Math.random() - 0.5);
    len = pool.slice(0, 5); next = 0; el.querySelector('#say').textContent = ''; draw();
  };
  el.querySelector('#new').onclick = fresh;
  goal(el, t, 'lengths', false);
  fresh();
}
