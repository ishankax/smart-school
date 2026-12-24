// Contour lines: a hill drawn as contours; move the cross-section line and see the hill's profile from the side.
import { svg, range, bindRanges, fmt, goal, nums } from './index.js';

const hill = (x, y) => 300 * Math.exp(-((x - 120) ** 2 + (y - 110) ** 2) / 3000) + 180 * Math.exp(-((x - 230) ** 2 + (y - 120) ** 2) / 1800);

export default function contours(el, { t }) {
  el.innerHTML = `<div class="lab-svg" id="pic"></div>
    <div class="lab-row">${range('y', t('lab.contours.line'), 20, 200, 5, 40)}</div>
    <div class="lab-nums" id="nums" aria-live="polite"></div><p class="lab-goal" id="goal"></p>`;
  const pic = svg('svg', { viewBox: '0 0 340 360', role: 'img', 'aria-label': t('lab.contours.name') });
  // Contours every 50 m, sampled on a grid: draw each cell edge where the height crosses a level (marching squares, coarse).
  const g = svg('g');
  for (let lvl = 50; lvl < 320; lvl += 50) {
    let d = '';
    for (let x = 0; x < 340; x += 4) for (let y = 0; y < 220; y += 4) {
      const a = hill(x, y) >= lvl, b = hill(x + 4, y) >= lvl, c = hill(x, y + 4) >= lvl;
      if (a !== b) d += `M${x + 2} ${y} v4`;
      if (a !== c) d += `M${x} ${y + 2} h4`;
    }
    g.append(svg('path', { d, stroke: lvl % 100 ? '#a16207' : '#7c2d12', 'stroke-width': 1.2, fill: 'none' }));
  }
  const cut = svg('line', { x1: 0, x2: 340, stroke: '#dc2626', 'stroke-width': 2 }), prof = svg('path', { fill: '#d6a46a', stroke: '#7c2d12', 'stroke-width': 2 });
  pic.append(svg('rect', { width: 340, height: 220, fill: '#f0fdf4' }), g, cut, svg('line', { x1: 0, x2: 340, y1: 350, y2: 350, stroke: 'currentColor' }), prof);
  el.querySelector('#pic').append(pic);
  const draw = () => {
    const { y } = get();
    el.querySelector('#y-v').textContent = y;
    cut.setAttribute('y1', y); cut.setAttribute('y2', y);
    let d = 'M0 350', top = 0;
    for (let x = 0; x <= 340; x += 4) { const h = hill(x, y); top = Math.max(top, h); d += ` L${x} ${350 - h * 0.4}`; }
    prof.setAttribute('d', `${d} L340 350 Z`);
    nums(el, [[t('lab.contours.top'), `${fmt(top, 0)} m`], [t('lab.contours.interval'), '50 m']]);
    goal(el, t, 'contours', top >= 295);
  };
  const get = bindRanges(el, ['y'], () => draw());
  draw();
}
