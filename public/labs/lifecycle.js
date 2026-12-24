// Life cycles: tap the stages of a butterfly, a frog or a paddy plant in the right order; the circle fills as you go.
import { svg, goal } from './index.js';
import { CYCLES } from './logic.js';

// A small drawing for each stage (simple shapes, no photos).
const DRAW = {
  egg: (g) => g.append(svg('ellipse', { cx: 0, cy: 0, rx: 9, ry: 12, fill: '#fef3c7', stroke: '#a16207', 'stroke-width': 2 })),
  caterpillar: (g) => [-12, -4, 4, 12].forEach((x) => g.append(svg('circle', { cx: x, cy: 0, r: 6, fill: '#22c55e' }))),
  pupa: (g) => g.append(svg('ellipse', { cx: 0, cy: 0, rx: 8, ry: 16, fill: '#a3e635', stroke: '#4d7c0f', 'stroke-width': 2 })),
  adult: (g, k) => (k === 'butterfly'
    ? g.append(svg('path', { d: 'M0 0 C-20 -20 -22 10 0 4 C22 10 20 -20 0 0 M0 4 C-14 20 -4 20 0 8 C4 20 14 20 0 4', fill: '#f97316' }))
    : g.append(svg('ellipse', { cx: 0, cy: 4, rx: 16, ry: 11, fill: '#16a34a' }), svg('circle', { cx: -7, cy: -6, r: 4, fill: '#fff' }), svg('circle', { cx: 7, cy: -6, r: 4, fill: '#fff' }))),
  tadpole: (g) => g.append(svg('circle', { cx: -5, cy: 0, r: 7, fill: '#334155' }), svg('path', { d: 'M1 0 Q10 -6 18 0', stroke: '#334155', 'stroke-width': 3, fill: 'none' })),
  froglet: (g) => g.append(svg('ellipse', { cx: 0, cy: 0, rx: 11, ry: 8, fill: '#4ade80' }), svg('path', { d: 'M10 0 Q16 2 20 0', stroke: '#4ade80', 'stroke-width': 3, fill: 'none' })),
  seed: (g) => g.append(svg('ellipse', { cx: 0, cy: 0, rx: 5, ry: 9, fill: '#d6b26e', stroke: '#a16207' })),
  seedling: (g) => g.append(svg('path', { d: 'M0 14 V-4 M0 2 Q-10 -6 -12 -12 M0 -4 Q8 -12 10 -16', stroke: '#22c55e', 'stroke-width': 3, fill: 'none' })),
  tillering: (g) => [-8, -3, 2, 7].forEach((x) => g.append(svg('path', { d: `M0 16 Q${x} 0 ${x * 2} -16`, stroke: '#16a34a', 'stroke-width': 3, fill: 'none' }))),
  flowering: (g) => { DRAW.tillering(g); [-12, 0, 12].forEach((x) => g.append(svg('circle', { cx: x, cy: -16, r: 3, fill: '#fde047' }))); },
  grain: (g) => [-10, -4, 2, 8].forEach((x, i) => g.append(svg('ellipse', { cx: x, cy: -8 + i * 4, rx: 3, ry: 6, fill: '#eab308' }))),
};

export default function lifecycle(el, { t }) {
  let kind = 'butterfly', next = 0, shuffled = [];
  const done = new Set();
  el.innerHTML = `<div class="lab-row">${Object.keys(CYCLES).map((k) => `<button class="btn small ${k === kind ? 'on' : 'ghost'}" data-c="${k}">${t(`lab.lifecycle.${k}`)}</button>`).join('')}</div>
    <div class="lab-svg narrow" id="pic"></div><p class="small soft">${t('lab.lifecycle.tap')}</p><div class="lab-row" id="opts"></div>
    <p class="lab-say" id="say" aria-live="polite"></p><p class="lab-goal" id="goal"></p>`;
  const pic = svg('svg', { viewBox: '-110 -110 220 220', role: 'img', 'aria-label': t('lab.lifecycle.name') });
  el.querySelector('#pic').append(pic);
  const stageName = (s) => t(`lab.lifecycle.${s === 'adult' ? kind : s}`);
  const draw = () => {
    const st = CYCLES[kind], n = st.length;
    pic.replaceChildren(svg('circle', { cx: 0, cy: 0, r: 72, fill: 'none', stroke: 'var(--line)', 'stroke-width': 3, 'stroke-dasharray': '6 6' }));
    st.forEach((s, i) => {
      const a = -Math.PI / 2 + (i / n) * 2 * Math.PI, g = svg('g', { transform: `translate(${72 * Math.cos(a)} ${72 * Math.sin(a)})` });
      g.append(svg('circle', { cx: 0, cy: 0, r: 26, fill: i < next ? 'var(--card)' : 'var(--muted)', stroke: i < next ? 'var(--ok)' : 'var(--line)', 'stroke-width': 3 }));
      if (i < next) DRAW[s](g, kind);
      else { const q = svg('text', { 'text-anchor': 'middle', y: 6, 'font-size': 18, fill: 'currentColor' }); q.textContent = i + 1; g.append(q); }
      pic.append(g);
    });
    el.querySelector('#opts').innerHTML = shuffled.map((s) => `<button class="btn ghost" data-s="${s}" ${st.indexOf(s) < next ? 'disabled' : ''}>${stageName(s)}</button>`).join('');
    el.querySelectorAll('[data-s]').forEach((b) => (b.onclick = () => {
      if (b.dataset.s === st[next]) { next++; el.querySelector('#say').textContent = next === n ? t('lab.lifecycle.done') : t('lab.lifecycle.yes'); if (next === n) done.add(kind); draw(); }
      else el.querySelector('#say').textContent = t('lab.lifecycle.no');
    }));
    goal(el, t, 'lifecycle', done.size === Object.keys(CYCLES).length);
  };
  const start = (k) => {
    kind = k; next = 0; shuffled = [...CYCLES[k]].sort(() => Math.random() - 0.5); el.querySelector('#say').textContent = '';
    el.querySelectorAll('[data-c]').forEach((x) => { x.classList.toggle('on', x.dataset.c === k); x.classList.toggle('ghost', x.dataset.c !== k); });
    draw();
  };
  el.querySelectorAll('[data-c]').forEach((b) => (b.onclick = () => start(b.dataset.c)));
  start(kind);
}
