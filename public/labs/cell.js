// Plant and animal cells: tap a part to see its name and job. Some parts are only in plant cells.
import { svg, goal, nums } from './index.js';

const PARTS = {
  wall: { plant: true, draw: (p) => p ? svg('rect', { x: 20, y: 20, width: 360, height: 200, rx: 18, fill: '#bbf7d0', stroke: '#15803d', 'stroke-width': 8 }) : null },
  membrane: { draw: (p) => p ? svg('rect', { x: 30, y: 30, width: 340, height: 180, rx: 14, fill: '#fef9c3', stroke: '#ca8a04', 'stroke-width': 3 })
    : svg('ellipse', { cx: 200, cy: 120, rx: 170, ry: 100, fill: '#fef9c3', stroke: '#ca8a04', 'stroke-width': 3 }) },
  cytoplasm: { draw: () => svg('circle', { cx: 300, cy: 175, r: 10, fill: '#fde68a', stroke: '#ca8a04', 'stroke-dasharray': '3 3' }) },
  vacuole: { plant: true, draw: (p) => p ? svg('rect', { x: 150, y: 60, width: 150, height: 110, rx: 30, fill: '#bfdbfe', stroke: '#2563eb', 'stroke-width': 2 }) : null },
  nucleus: { draw: () => svg('circle', { cx: 95, cy: 90, r: 32, fill: '#c4b5fd', stroke: '#6d28d9', 'stroke-width': 3 }) },
  mitochondrion: { draw: () => svg('ellipse', { cx: 95, cy: 175, rx: 26, ry: 12, fill: '#fca5a5', stroke: '#b91c1c', 'stroke-width': 2 }) },
  chloroplast: { plant: true, draw: (p) => p ? svg('ellipse', { cx: 330, cy: 80, rx: 22, ry: 13, fill: '#4ade80', stroke: '#166534', 'stroke-width': 2 }) : null },
};

export default function cell(el, { t }) {
  let plant = true, picked = null;
  const found = new Set();
  el.innerHTML = `<div class="lab-row"><button class="btn small ghost" data-k="1">${t('lab.cell.plant')}</button><button class="btn small ghost" data-k="0">${t('lab.cell.animal')}</button></div>
    <div class="lab-svg" id="pic"></div><div class="lab-nums" id="nums" aria-live="polite"></div><p class="lab-goal" id="goal"></p>`;
  const pic = svg('svg', { viewBox: '0 0 400 240', role: 'group', 'aria-label': t('lab.cell.name') });
  el.querySelector('#pic').append(pic);
  const draw = () => {
    pic.replaceChildren();
    for (const [k, part] of Object.entries(PARTS)) {
      const s = part.draw(plant);
      if (!s) continue;
      Object.entries({ role: 'button', tabindex: 0, 'aria-label': t(`lab.cell.${k}`), cursor: 'pointer' }).forEach(([a, v]) => s.setAttribute(a, v));
      if (picked === k) s.setAttribute('stroke-width', 6);
      const pick = () => { picked = k; if (plant && part.plant) found.add(k); draw(); };
      s.onclick = pick; s.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } };
      pic.append(s);
    }
    el.querySelectorAll('[data-k]').forEach((b) => b.classList.toggle('on', (b.dataset.k === '1') === plant));
    nums(el, picked ? [[t(`lab.cell.${picked}`), t(`lab.cell.${picked}Job`)]] : [[t('lab.cell.tap'), '']]);
    goal(el, t, 'cell', found.size === 3);
  };
  el.querySelectorAll('[data-k]').forEach((b) => (b.onclick = () => { plant = b.dataset.k === '1'; picked = null; draw(); }));
  draw();
}
