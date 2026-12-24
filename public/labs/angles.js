// Angles and turns: turn the arm; see the angle in degrees, its name, and quarter, half and full turns.
import { svg, range, bindRanges, goal, nums } from './index.js';
import { angleName } from './logic.js';

export default function angles(el, { t }) {
  const met = new Set();
  el.innerHTML = `<div class="lab-svg narrow" id="pic"></div><div class="lab-row">${range('d', t('lab.angles.turn'), 0, 360, 5, 45)}</div>
    <div class="lab-nums" id="nums" aria-live="polite"></div><p class="lab-goal" id="goal"></p>`;
  const pic = svg('svg', { viewBox: '0 0 220 220', role: 'img', 'aria-label': t('lab.angles.name') });
  const arc = svg('path', { fill: 'rgba(249,115,22,.25)', stroke: '#f97316', 'stroke-width': 2 });
  const arm = svg('line', { x1: 110, y1: 110, x2: 200, y2: 110, stroke: 'var(--primary)', 'stroke-width': 6, 'stroke-linecap': 'round' });
  const sq = svg('rect', { x: 110, y: 90, width: 20, height: 20, fill: 'none', stroke: '#ef4444', 'stroke-width': 2 });
  pic.append(arc, svg('line', { x1: 110, y1: 110, x2: 200, y2: 110, stroke: 'currentColor', 'stroke-width': 6, 'stroke-linecap': 'round' }), arm, sq, svg('circle', { cx: 110, cy: 110, r: 6, fill: 'currentColor' }));
  el.querySelector('#pic').append(pic);
  const get = bindRanges(el, ['d'], () => draw());
  const draw = () => {
    const { d } = get(), a = (d * Math.PI) / 180;
    el.querySelector('#d-v').textContent = `${d}°`;
    const x = 110 + 90 * Math.cos(a), y = 110 - 90 * Math.sin(a);
    arm.setAttribute('x2', x); arm.setAttribute('y2', y);
    const ex = 110 + 40 * Math.cos(a), ey = 110 - 40 * Math.sin(a);
    arc.setAttribute('d', d >= 360 ? 'M150 110 A40 40 0 1 0 70 110 A40 40 0 1 0 150 110' : d === 0 ? '' : `M110 110 L150 110 A40 40 0 ${d > 180 ? 1 : 0} 0 ${ex} ${ey} Z`);
    sq.style.display = d === 90 ? '' : 'none';
    const name = angleName(d);
    met.add(name);
    const turns = { 90: 'quarter', 180: 'half', 270: 'threeQuarter', 360: 'full' }[d];
    nums(el, [[t('lab.angles.angle'), `${d}°`], [t('lab.angles.kind'), t(`lab.angles.${name}`)], ...(turns ? [[t(`lab.angles.${turns}`), '']] : [])]);
    goal(el, t, 'angles', ['acute', 'right', 'obtuse', 'straight', 'reflex'].every((k) => met.has(k)));
  };
  draw();
}
