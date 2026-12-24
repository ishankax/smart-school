// Balance scale: a box of unknown weight on the left; add weights on the right until the beam is level.
import { svg } from './index.js';

export default function balance(el, { t }) {
  let box = 0, right = [];
  const fresh = () => { box = 2 + Math.floor(Math.random() * 14); right = []; };
  fresh();
  el.innerHTML = `
    <div class="lab-svg" id="pic"></div>
    <div class="lab-row">${[1, 2, 5].map((w) => `<button class="btn" data-w="${w}">+ ${t('lab.balance.unit', { n: w })}</button>`).join('')}
      <button class="btn ghost" id="undo">${t('lab.balance.undo')}</button>
      <button class="btn ghost" id="new">${t('lab.balance.new')}</button></div>
    <p class="lab-say" id="say" aria-live="polite"></p>`;
  const pic = svg('svg', { viewBox: '0 0 400 240', role: 'img', 'aria-label': t('lab.balance.name') });
  pic.append(svg('path', { d: 'M200 70 L170 220 H230 Z', fill: 'var(--muted)', stroke: 'currentColor', 'stroke-width': 3 }));
  const beam = svg('g');
  beam.append(svg('rect', { x: 40, y: 64, width: 320, height: 12, rx: 6, fill: 'var(--primary)' }));
  const pan = (x) => {
    const g = svg('g');
    g.append(svg('line', { x1: x, y1: 70, x2: x, y2: 120, stroke: 'currentColor', 'stroke-width': 2 }));
    g.append(svg('path', { d: `M${x - 55} 120 H${x + 55} L${x + 40} 135 H${x - 40} Z`, fill: 'var(--card)', stroke: 'currentColor', 'stroke-width': 3 }));
    const load = svg('g');
    g.append(load);
    return [g, load];
  };
  const [lg, lload] = pan(70), [rg, rload] = pan(330);
  pic.append(beam, lg, rg, svg('circle', { cx: 200, cy: 70, r: 7, fill: 'currentColor' }));
  el.querySelector('#pic').append(pic);
  const sum = () => right.reduce((a, b) => a + b, 0);
  const draw = () => {
    const d = Math.max(-1, Math.min(1, (sum() - box) / 6)); // right heavier: positive, beam tips right-down
    const a = (d * 14 * Math.PI) / 180;
    beam.setAttribute('transform', `rotate(${d * 14} 200 70)`);
    // Pans hang straight down from the beam ends.
    for (const [g, x] of [[lg, 70], [rg, 330]]) g.setAttribute('transform', `translate(${(x - 200) * (Math.cos(a) - 1)} ${(x - 200) * Math.sin(a)})`);
    lload.replaceChildren(svg('rect', { x: 45, y: 82, width: 50, height: 38, rx: 4, fill: '#a16207' }));
    const q = svg('text', { x: 70, y: 108, 'text-anchor': 'middle', 'font-size': 20, 'font-weight': 800, fill: '#fff' });
    q.textContent = sum() === box ? box : '?';
    lload.append(q);
    rload.replaceChildren();
    right.forEach((w, i) => {
      const x = 285 + (i % 4) * 22, y = 112 - Math.floor(i / 4) * 16, h = 8 + w * 2;
      rload.append(svg('rect', { x, y: y - h + 8, width: 20, height: h, rx: 3, fill: w === 5 ? '#4f46e5' : w === 2 ? '#0e7c86' : '#f97316' }));
    });
    const s = sum();
    el.querySelector('#say').textContent = s === box ? t('lab.balance.level', { n: box })
      : s < box ? t('lab.balance.light', { n: s }) : t('lab.balance.heavy', { n: s });
    el.querySelector('#undo').disabled = !right.length;
  };
  el.querySelectorAll('[data-w]').forEach((b) => (b.onclick = () => { if (right.length < 16) right.push(Number(b.dataset.w)); draw(); }));
  el.querySelector('#undo').onclick = () => { right.pop(); draw(); };
  el.querySelector('#new').onclick = () => { fresh(); draw(); };
  draw();
}
