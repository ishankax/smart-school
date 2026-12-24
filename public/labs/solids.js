// Solid shapes: pick a solid, see it drawn, count its faces, edges and corners; spin it to look round the back.
import { svg, range, bindRanges, goal, nums } from './index.js';
import { SOLIDS } from './logic.js';

// Corners and edges of the flat-faced solids (x, y, z around 0), drawn with a simple turn and tilt.
const SHAPE = {
  cube: { v: [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], e: '01 12 23 30 45 56 67 74 04 15 26 37' },
  cuboid: { v: [[-1.6, -0.8, -1], [1.6, -0.8, -1], [1.6, 0.8, -1], [-1.6, 0.8, -1], [-1.6, -0.8, 1], [1.6, -0.8, 1], [1.6, 0.8, 1], [-1.6, 0.8, 1]], e: '01 12 23 30 45 56 67 74 04 15 26 37' },
  prism: { v: [[-1, 1, -1.4], [1, 1, -1.4], [0, -0.8, -1.4], [-1, 1, 1.4], [1, 1, 1.4], [0, -0.8, 1.4]], e: '01 12 20 34 45 53 03 14 25' },
  pyramid: { v: [[-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1], [0, -1.2, 0]], e: '01 12 23 30 04 14 24 34' },
};

export default function solids(el, { t }) {
  let pick = 'cube';
  const seen = new Set();
  el.innerHTML = `<div class="lab-row">${Object.keys(SOLIDS).map((k) => `<button class="btn small ${k === pick ? 'on' : 'ghost'}" data-s="${k}">${t(`lab.solids.${k}`)}</button>`).join('')}</div>
    <div class="lab-svg narrow" id="pic"></div><div class="lab-row">${range('a', t('lab.solids.spin'), 0, 360, 5, 30)}</div>
    <div class="lab-nums" id="nums" aria-live="polite"></div><p class="lab-goal" id="goal"></p>`;
  const pic = svg('svg', { viewBox: '-120 -110 240 220', role: 'img', 'aria-label': t('lab.solids.name') });
  el.querySelector('#pic').append(pic);
  const get = bindRanges(el, ['a'], () => draw());
  const draw = () => {
    const { a } = get(), r = (a * Math.PI) / 180, tilt = 0.45;
    el.querySelector('#a-v').textContent = `${a}°`;
    pic.replaceChildren();
    const P = ([x, y, z]) => {
      const X = x * Math.cos(r) + z * Math.sin(r), Z = -x * Math.sin(r) + z * Math.cos(r);
      return [X * 45, (y * Math.cos(tilt) - Z * Math.sin(tilt)) * 45];
    };
    const ink = { stroke: 'var(--primary)', 'stroke-width': 3, fill: 'none' };
    if (SHAPE[pick]) {
      const v = SHAPE[pick].v.map(P);
      SHAPE[pick].e.split(' ').forEach(([i, j]) => pic.append(svg('line', { x1: v[i][0], y1: v[i][1], x2: v[j][0], y2: v[j][1], ...ink })));
      v.forEach(([x, y]) => pic.append(svg('circle', { cx: x, cy: y, r: 4, fill: '#f97316' })));
    } else if (pick === 'sphere') {
      pic.append(svg('circle', { cx: 0, cy: 0, r: 70, ...ink }), svg('ellipse', { cx: 0, cy: 0, rx: 70, ry: 22, ...ink, 'stroke-dasharray': '6 5' }));
    } else {
      const ry = 18, top = pick === 'cone' ? null : -60;
      pic.append(svg('ellipse', { cx: 0, cy: 60, rx: 55, ry, ...ink }));
      if (top === null) pic.append(svg('path', { d: 'M-55 60 L0 -70 L55 60', ...ink }), svg('circle', { cx: 0, cy: -70, r: 4, fill: '#f97316' }));
      else pic.append(svg('ellipse', { cx: 0, cy: top, rx: 55, ry, ...ink }), svg('path', { d: `M-55 ${top} V60 M55 ${top} V60`, ...ink }));
    }
    const [f, e, c] = SOLIDS[pick];
    nums(el, [[t('lab.solids.faces'), f], [t('lab.solids.edges'), e], [t('lab.solids.corners'), c]]);
    seen.add(pick);
    goal(el, t, 'solids', seen.size === Object.keys(SOLIDS).length);
  };
  el.querySelectorAll('[data-s]').forEach((b) => (b.onclick = () => {
    pick = b.dataset.s;
    el.querySelectorAll('[data-s]').forEach((x) => { x.classList.toggle('on', x === b); x.classList.toggle('ghost', x !== b); });
    draw();
  }));
  draw();
}
