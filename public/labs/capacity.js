// How much does it hold? Fill each container with cups of water and find which holds the most.
// Then pour one into a different shape: the water looks taller or shorter, but the amount stays the same.
import { svg, goal } from './index.js';
import { mark } from './picks.js';

export default function capacity(el, { t }) {
  // Container: [x, width, height] in the drawing; cups = how many cups fill it.
  const box = [{ x: 20, w: 50, h: 130 }, { x: 115, w: 100, h: 60 }, { x: 245, w: 70, h: 90 }];
  const cups = [5, 6, 4].sort(() => Math.random() - 0.5);
  const fill = [0, 0, 0];
  let sel = 0, answered = false;
  el.innerHTML = `<div class="lab-svg" id="pic"></div><div class="lab-row">
    ${box.map((_, i) => `<button class="btn small ghost" data-b="${i}">${t('lab.capacity.box', { n: i + 1 })}</button>`).join('')}</div>
    <div class="lab-row"><button class="btn" id="cup">${t('lab.capacity.cup')}</button><button class="btn ghost" id="pour">${t('lab.capacity.pour')}</button><button class="btn ghost" id="empty">${t('lab.capacity.empty')}</button></div>
    <p class="lab-nums" id="nums" aria-live="polite"></p><p class="small soft">${t('lab.capacity.ask')}</p><div class="lab-row" id="most"></div>
    <p class="lab-say" id="say" aria-live="polite"></p><p class="lab-goal" id="goal"></p>`;
  const q = (s) => el.querySelector(s);
  const pic = svg('svg', { viewBox: '0 0 340 160', role: 'img', 'aria-label': t('lab.capacity.name') });
  q('#pic').append(pic);
  const draw = () => {
    pic.replaceChildren();
    box.forEach((b, i) => {
      const lvl = (fill[i] / cups[i]) * b.h;
      pic.append(svg('rect', { x: b.x, y: 150 - lvl, width: b.w, height: lvl, fill: '#60a5fa' }),
        svg('path', { d: `M${b.x} ${150 - b.h} V150 H${b.x + b.w} V${150 - b.h}`, fill: 'none', stroke: i === sel ? 'var(--primary)' : 'currentColor', 'stroke-width': i === sel ? 4 : 2 }));
      const s = svg('text', { x: b.x + b.w / 2, y: 145 - b.h, 'text-anchor': 'middle', 'font-size': 12, fill: 'currentColor' }); s.textContent = i + 1; pic.append(s);
    });
    q('#nums').innerHTML = box.map((_, i) => `<span>${t('lab.capacity.box', { n: i + 1 })}: <b>${fill[i] === cups[i] ? t('lab.capacity.full', { n: cups[i] }) : t('lab.capacity.cups', { n: fill[i] })}</b></span>`).join('');
    el.querySelectorAll('[data-b]').forEach((x) => x.classList.toggle('on', Number(x.dataset.b) === sel));
    const allFull = fill.every((f, i) => f === cups[i]);
    q('#most').innerHTML = allFull ? box.map((_, i) => `<button class="btn ghost" data-m="${i}">${t('lab.capacity.box', { n: i + 1 })}</button>`).join('') : '';
    q('#most').querySelectorAll('[data-m]').forEach((b) => (b.onclick = () => {
      const ok = cups[Number(b.dataset.m)] === Math.max(...cups);
      mark(b, ok);
      q('#say').textContent = ok ? t('lab.capacity.yes') : t('lab.capacity.no');
      if (ok) { answered = true; goal(el, t, 'capacity', answered); }
    }));
  };
  el.querySelectorAll('[data-b]').forEach((b) => (b.onclick = () => { sel = Number(b.dataset.b); draw(); }));
  q('#cup').onclick = () => { if (fill[sel] < cups[sel]) fill[sel]++; else q('#say').textContent = t('lab.capacity.spill'); draw(); };
  q('#pour').onclick = () => {
    const to = (sel + 1) % 3, moved = Math.min(fill[sel], cups[to] - fill[to]);
    fill[to] += moved; fill[sel] -= moved;
    q('#say').textContent = t('lab.capacity.poured', { n: moved, a: sel + 1, b: to + 1 });
    sel = to; draw();
  };
  q('#empty').onclick = () => { fill[sel] = 0; q('#say').textContent = ''; draw(); };
  goal(el, t, 'capacity', false);
  draw();
}
