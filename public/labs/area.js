// Area and perimeter: colour squares on a grid; the area is the number of squares, the perimeter the edge around them.
import { svg, goal, nums } from './index.js';
import { perimeter } from './logic.js';

const W = 10, H = 8, S = 28;

export default function area(el, { t }) {
  const cells = new Set();
  el.innerHTML = `<div class="lab-svg" id="pic"></div><div class="lab-nums" id="nums" aria-live="polite"></div>
    <div class="lab-row"><button class="btn ghost" id="clear">${t('lab.area.clear')}</button></div><p class="lab-goal" id="goal"></p>`;
  const pic = svg('svg', { viewBox: `0 0 ${W * S + 2} ${H * S + 2}`, role: 'img', 'aria-label': t('lab.area.name') });
  el.querySelector('#pic').append(pic);
  const draw = () => {
    pic.replaceChildren();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const k = `${x},${y}`;
      const r = svg('rect', { x: 1 + x * S, y: 1 + y * S, width: S, height: S, stroke: 'var(--line)', fill: cells.has(k) ? '#34d399' : 'var(--card)', style: 'cursor:pointer' });
      r.onclick = () => { cells.has(k) ? cells.delete(k) : cells.add(k); draw(); };
      pic.append(r);
    }
    const a = cells.size, p = perimeter(cells);
    nums(el, [[t('lab.area.area'), t('lab.area.squares', { n: a })], [t('lab.area.perimeter'), t('lab.area.sides', { n: p })]]);
    goal(el, t, 'area', a === 12 && p === 14);
  };
  el.querySelector('#clear').onclick = () => { cells.clear(); draw(); };
  draw();
}
