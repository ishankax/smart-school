// Clock: move the hands with buttons or the slider; a challenge asks for a time to show.
import { svg } from './index.js';

export default function clock(el, { t }) {
  let m = 3 * 60, goal = null; // minutes after 12:00, 0..719
  el.innerHTML = `
    <div class="lab-svg narrow" id="pic"></div>
    <p class="lab-big" id="dig" aria-live="polite"></p>
    <div class="lab-row">
      <button class="btn ghost small" data-d="-60">−1 ${t('lab.clock.hour')}</button>
      <button class="btn ghost small" data-d="-5">−5 ${t('lab.clock.min')}</button>
      <button class="btn ghost small" data-d="5">+5 ${t('lab.clock.min')}</button>
      <button class="btn ghost small" data-d="60">+1 ${t('lab.clock.hour')}</button></div>
    <label class="lab-row"><span class="small soft">${t('lab.clock.slide')}</span>
      <input type="range" id="r" min="0" max="715" step="5" style="flex:1"></label>
    <div class="lab-row"><button class="btn accent" id="ask">${t('lab.clock.ask')}</button>
      <button class="btn" id="check" hidden>${t('lab.clock.check')}</button></div>
    <p class="lab-say" id="say" aria-live="polite"></p>`;
  const pic = svg('svg', { viewBox: '0 0 300 300', role: 'img', 'aria-label': t('lab.clock.name') });
  pic.append(svg('circle', { cx: 150, cy: 150, r: 135, fill: 'var(--card)', stroke: 'var(--primary)', 'stroke-width': 8 }));
  for (let i = 0; i < 60; i++) {
    const a = (i * Math.PI) / 30, big = i % 5 === 0;
    pic.append(svg('line', { x1: 150 + Math.sin(a) * (big ? 112 : 120), y1: 150 - Math.cos(a) * (big ? 112 : 120), x2: 150 + Math.sin(a) * 127,
      y2: 150 - Math.cos(a) * 127, stroke: 'currentColor', 'stroke-width': big ? 4 : 1.5 }));
    if (big) {
      const n = svg('text', { x: 150 + Math.sin(a) * 92, y: 150 - Math.cos(a) * 92 + 8, 'text-anchor': 'middle', 'font-size': 24, 'font-weight': 800, fill: 'currentColor' });
      n.textContent = i / 5 || 12;
      pic.append(n);
    }
  }
  const hh = svg('line', { x1: 150, y1: 150, x2: 150, y2: 85, stroke: 'currentColor', 'stroke-width': 9, 'stroke-linecap': 'round' });
  const mh = svg('line', { x1: 150, y1: 150, x2: 150, y2: 40, stroke: 'var(--accent, #f97316)', 'stroke-width': 6, 'stroke-linecap': 'round' });
  pic.append(hh, mh, svg('circle', { cx: 150, cy: 150, r: 8, fill: 'currentColor' }));
  el.querySelector('#pic').append(pic);
  const fmt = (x) => `${Math.floor(x / 60) || 12}:${String(x % 60).padStart(2, '0')}`;
  const words = (x) => {
    const h = Math.floor(x / 60) || 12, mm = x % 60, next = (h % 12) + 1;
    if (mm === 0) return t('lab.clock.oclock', { h });
    if (mm === 30) return t('lab.clock.half', { h });
    if (mm === 15) return t('lab.clock.quarterPast', { h });
    if (mm === 45) return t('lab.clock.quarterTo', { h: next });
    return mm < 30 ? t('lab.clock.past', { m: mm, h }) : t('lab.clock.to', { m: 60 - mm, h: next });
  };
  const draw = () => {
    const ma = (m % 60) * 6, ha = (m / 60) * 30;
    mh.setAttribute('transform', `rotate(${ma} 150 150)`);
    hh.setAttribute('transform', `rotate(${ha} 150 150)`);
    el.querySelector('#r').value = m;
    el.querySelector('#dig').textContent = `${fmt(m)} · ${words(m)}`;
  };
  const set = (x) => { m = ((x % 720) + 720) % 720; draw(); };
  el.querySelectorAll('[data-d]').forEach((b) => (b.onclick = () => set(m + Number(b.dataset.d))));
  el.querySelector('#r').oninput = (e) => set(Number(e.target.value));
  el.querySelector('#ask').onclick = () => {
    goal = 5 * Math.floor(Math.random() * 144);
    el.querySelector('#check').hidden = false;
    el.querySelector('#say').textContent = t('lab.clock.show', { time: words(goal) });
  };
  el.querySelector('#check').onclick = () => {
    el.querySelector('#say').textContent = m === goal ? t('lab.clock.right') : t('lab.clock.again', { time: words(goal) });
  };
  draw();
}
