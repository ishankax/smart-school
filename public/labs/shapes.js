// Shapes: pick a shape, tap each corner to count it, then see its sides and corners.
import { svg } from './index.js';

const R = 105, C = 150;
const poly = (n, turn = -Math.PI / 2) => Array.from({ length: n }, (_, i) => [C + R * Math.cos(turn + (2 * Math.PI * i) / n), C + R * Math.sin(turn + (2 * Math.PI * i) / n)]);
const SHAPES = {
  triangle: poly(3),
  square: [[60, 60], [240, 60], [240, 240], [60, 240]],
  rectangle: [[30, 90], [270, 90], [270, 210], [30, 210]],
  pentagon: poly(5),
  hexagon: poly(6, 0),
  circle: [],
};

export default function shapes(el, { t }) {
  let cur = 'triangle';
  let found = new Set();
  el.innerHTML = `
    <div class="lab-row" role="radiogroup" aria-label="${t('lab.shapes.pick')}">${Object.keys(SHAPES).map((k) =>
      `<button type="button" role="radio" class="btn ghost small" data-k="${k}">${t(`lab.shapes.${k}`)}</button>`).join('')}</div>
    <div class="lab-svg narrow" id="pic"></div>
    <p class="lab-say" id="say" aria-live="polite"></p>`;
  const draw = () => {
    el.querySelectorAll('[data-k]').forEach((b) => { b.classList.toggle('on', b.dataset.k === cur); b.setAttribute('aria-checked', b.dataset.k === cur); });
    const pts = SHAPES[cur];
    const pic = svg('svg', { viewBox: '0 0 300 300', role: 'img', 'aria-label': t(`lab.shapes.${cur}`) });
    if (!pts.length) {
      pic.append(svg('circle', { cx: C, cy: C, r: R, fill: 'var(--muted)', stroke: 'var(--primary)', 'stroke-width': 5 }));
    } else {
      pic.append(svg('polygon', { points: pts.map((p) => p.join(',')).join(' '), fill: 'var(--muted)', stroke: 'var(--primary)', 'stroke-width': 5, 'stroke-linejoin': 'round' }));
      pts.forEach(([x, y], i) => {
        const on = found.has(i);
        // Visible dot r=18, plus a transparent ring so the tap area stays above 44px on a phone.
        const dot = svg('g', { tabindex: 0, role: 'button', 'aria-label': `${t('lab.shapes.corner')} ${i + 1}`, style: 'cursor:pointer' });
        dot.append(svg('circle', { cx: x, cy: y, r: 30, fill: 'transparent' }),
          svg('circle', { cx: x, cy: y, r: 18, fill: on ? 'var(--accent, #f97316)' : '#fff', stroke: 'var(--primary)', 'stroke-width': 4 }));
        const hit = () => { found.add(i); draw(); };
        dot.addEventListener('click', hit);
        dot.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); hit(); } });
        pic.append(dot);
        if (on) {
          const n = svg('text', { x, y: y + 5, 'text-anchor': 'middle', 'font-size': 15, 'font-weight': 800, fill: '#fff', 'pointer-events': 'none' });
          n.textContent = [...found].indexOf(i) + 1;
          pic.append(n);
        }
      });
    }
    el.querySelector('#pic').replaceChildren(pic);
    const n = pts.length;
    el.querySelector('#say').textContent = !n ? t('lab.shapes.round')
      : found.size < n ? t('lab.shapes.tap', { n: found.size })
      : t('lab.shapes.done', { shape: t(`lab.shapes.${cur}`), n });
  };
  el.querySelectorAll('[data-k]').forEach((b) => (b.onclick = () => { cur = b.dataset.k; found = new Set(); draw(); }));
  draw();
}
