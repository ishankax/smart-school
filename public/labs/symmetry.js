// Symmetry: half a picture is coloured on the left; tap squares on the right to finish the mirror image.
import { svg, goal } from './index.js';
import { symmetric } from './logic.js';

const W = 8, H = 8, S = 30;

export default function symmetry(el, { t }) {
  let cells = new Set();
  el.innerHTML = `<div class="lab-svg narrow" id="pic"></div>
    <div class="lab-row"><button class="btn ghost" id="new">${t('lab.symmetry.next')}</button><button class="btn ghost" id="clear">${t('lab.symmetry.clear')}</button></div>
    <p class="lab-say" id="say" aria-live="polite"></p><p class="lab-goal" id="goal"></p>`;
  const pic = svg('svg', { viewBox: `0 0 ${W * S + 2} ${H * S + 2}`, role: 'img', 'aria-label': t('lab.symmetry.name') });
  el.querySelector('#pic').append(pic);
  let left = new Set();
  const draw = () => {
    pic.replaceChildren();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const k = `${x},${y}`, mine = x >= W / 2;
      const r = svg('rect', { x: 1 + x * S, y: 1 + y * S, width: S, height: S, stroke: 'var(--line)',
        fill: cells.has(k) ? (mine ? '#f97316' : '#0e7c86') : 'var(--card)', style: mine ? 'cursor:pointer' : '' });
      if (mine) r.onclick = () => { cells.has(k) ? cells.delete(k) : cells.add(k); draw(); };
      pic.append(r);
    }
    pic.append(svg('line', { x1: 1 + (W / 2) * S, y1: 0, x2: 1 + (W / 2) * S, y2: H * S + 2, stroke: '#ef4444', 'stroke-width': 3, 'stroke-dasharray': '6 4' }));
    const done = symmetric(cells, W);
    el.querySelector('#say').textContent = done ? t('lab.symmetry.yes') : t('lab.symmetry.left', { n: [...left].filter((k) => { const [x, y] = k.split(','); return !cells.has(`${W - 1 - x},${y}`); }).length });
    goal(el, t, 'symmetry', done);
  };
  const fresh = () => {
    left = new Set();
    for (let y = 0; y < H; y++) for (let x = 0; x < W / 2; x++) if (Math.random() < 0.35) left.add(`${x},${y}`);
    if (!left.size) left.add('3,3');
    cells = new Set(left); draw();
  };
  el.querySelector('#new').onclick = fresh;
  el.querySelector('#clear').onclick = () => { cells = new Set(left); draw(); };
  fresh();
}
