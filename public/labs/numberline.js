// Number line: pick a start, add or take away, and watch the frog hop one step at a time.
import { svg, calm } from './index.js';

export default function numberline(el, { t }) {
  const MAX = 20;
  let start = 4, by = 3, op = '+', busy = false;
  el.innerHTML = `
    <div class="lab-row">
      <div class="stepper"><span class="small soft">${t('lab.numberline.start')}</span>
        <button class="btn ghost small" data-d="start,-1" aria-label="${t('lab.less')}">−</button><b id="s"></b>
        <button class="btn ghost small" data-d="start,1" aria-label="${t('lab.more')}">+</button></div>
      <div class="seg" role="radiogroup" aria-label="${t('lab.numberline.op')}">
        <button type="button" role="radio" data-op="+">+ ${t('lab.numberline.add')}</button>
        <button type="button" role="radio" data-op="-">− ${t('lab.numberline.take')}</button></div>
      <div class="stepper"><span class="small soft">${t('lab.numberline.hops')}</span>
        <button class="btn ghost small" data-d="by,-1" aria-label="${t('lab.less')}">−</button><b id="b"></b>
        <button class="btn ghost small" data-d="by,1" aria-label="${t('lab.more')}">+</button></div>
      <button class="btn accent" id="go">${t('lab.numberline.go')}</button></div>
    <div class="lab-svg" id="pic"></div>
    <p class="lab-say" id="eq" aria-live="polite"></p>`;
  const W = 640, Y = 110, X = (n) => 20 + (n * (W - 40)) / MAX;
  const pic = svg('svg', { viewBox: `0 0 ${W} 160`, role: 'img', 'aria-label': t('lab.numberline.name') });
  pic.append(svg('line', { x1: 10, y1: Y, x2: W - 10, y2: Y, stroke: 'currentColor', 'stroke-width': 3 }));
  for (let n = 0; n <= MAX; n++) {
    pic.append(svg('line', { x1: X(n), y1: Y - 8, x2: X(n), y2: Y + 8, stroke: 'currentColor', 'stroke-width': 2 }));
    const tx = svg('text', { x: X(n), y: Y + 30, 'text-anchor': 'middle', 'font-size': 16, fill: 'currentColor' });
    tx.textContent = n;
    pic.append(tx);
  }
  const trail = svg('g', { fill: 'none', stroke: 'var(--accent, #f97316)', 'stroke-width': 3 });
  const frog = svg('circle', { r: 13, cy: Y - 14, fill: 'var(--primary)' });
  pic.append(trail, frog);
  el.querySelector('#pic').append(pic);
  const end = () => (op === '+' ? start + by : start - by);
  const draw = () => {
    el.querySelector('#s').textContent = start;
    el.querySelector('#b').textContent = by;
    el.querySelectorAll('[data-op]').forEach((b) => { b.classList.toggle('on', b.dataset.op === op); b.setAttribute('aria-checked', b.dataset.op === op); });
    frog.setAttribute('cx', X(start));
    trail.replaceChildren();
    const e = end();
    el.querySelector('#eq').textContent = e < 0 || e > MAX ? t('lab.numberline.off', { max: MAX }) : `${start} ${op === '+' ? '+' : '−'} ${by} = ?`;
    el.querySelector('#go').disabled = e < 0 || e > MAX;
  };
  el.querySelectorAll('[data-d]').forEach((b) => (b.onclick = () => {
    if (busy) return;
    const [k, d] = b.dataset.d.split(',');
    if (k === 'start') start = Math.min(MAX, Math.max(0, start + Number(d)));
    else by = Math.min(10, Math.max(1, by + Number(d)));
    draw();
  }));
  el.querySelectorAll('[data-op]').forEach((b) => (b.onclick = () => { if (!busy) { op = b.dataset.op; draw(); } }));
  el.querySelector('#go').onclick = async () => {
    if (busy) return;
    busy = true;
    draw();
    const step = op === '+' ? 1 : -1;
    let at = start;
    for (let i = 0; i < by; i++) {
      const a = X(at), b = X(at + step);
      trail.append(svg('path', { d: `M${a} ${Y - 14} Q${(a + b) / 2} ${Y - 70} ${b} ${Y - 14}` }));
      at += step;
      frog.setAttribute('cx', b);
      el.querySelector('#eq').textContent = `${i + 1}…`;
      await new Promise((r) => setTimeout(r, calm() ? 60 : 450));
    }
    el.querySelector('#eq').textContent = `${start} ${op === '+' ? '+' : '−'} ${by} = ${at}`;
    busy = false;
  };
  draw();
}
