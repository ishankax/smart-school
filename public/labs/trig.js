// The unit circle: turn the angle and read sin, cos and tan; the sine graph is drawn beside it.
import { svg, range, bindRanges, fmt, goal, nums } from './index.js';

export default function trig(el, { t }) {
  el.innerHTML = `<div class="lab-svg" id="pic"></div>
    <div class="lab-row">${range('d', t('lab.trig.angle'), 0, 360, 1, 30)}</div>
    <div class="lab-nums" id="nums" aria-live="polite"></div><p class="lab-goal" id="goal"></p>`;
  const R = 70, CX = 90, CY = 100;
  const pic = svg('svg', { viewBox: '0 0 420 200', role: 'img', 'aria-label': t('lab.trig.name') });
  let wave = '';
  for (let d = 0; d <= 360; d += 5) wave += `${d ? 'L' : 'M'}${190 + d * 0.6} ${CY - R * Math.sin((d * Math.PI) / 180)}`;
  const radius = svg('line', { x1: CX, y1: CY, stroke: 'var(--primary)', 'stroke-width': 3 });
  const sinL = svg('line', { stroke: '#dc2626', 'stroke-width': 3 }), cosL = svg('line', { y1: CY, y2: CY, stroke: '#2563eb', 'stroke-width': 3 });
  const pt = svg('circle', { r: 5, fill: 'var(--primary)' }), gpt = svg('circle', { r: 5, fill: '#dc2626' });
  pic.append(svg('circle', { cx: CX, cy: CY, r: R, fill: 'none', stroke: 'var(--line)', 'stroke-width': 2 }),
    svg('path', { d: `M${CX - R - 10} ${CY} H${CX + R + 10} M${CX} ${CY - R - 10} V${CY + R + 10} M190 ${CY} H410`, stroke: 'currentColor' }),
    svg('path', { d: wave, fill: 'none', stroke: '#dc2626', 'stroke-width': 1.5, opacity: 0.5 }), radius, sinL, cosL, pt, gpt);
  el.querySelector('#pic').append(pic);
  const draw = () => {
    const { d } = get(), r = (d * Math.PI) / 180, s = Math.sin(r), c = Math.cos(r), x = CX + R * c, y = CY - R * s;
    el.querySelector('#d-v').textContent = `${d}°`;
    radius.setAttribute('x2', x); radius.setAttribute('y2', y);
    pt.setAttribute('cx', x); pt.setAttribute('cy', y);
    sinL.setAttribute('x1', x); sinL.setAttribute('x2', x); sinL.setAttribute('y1', CY); sinL.setAttribute('y2', y);
    cosL.setAttribute('x1', CX); cosL.setAttribute('x2', x);
    gpt.setAttribute('cx', 190 + d * 0.6); gpt.setAttribute('cy', y);
    const tn = Math.abs(c) < 1e-9 ? '∞' : fmt(s / c, 3);
    nums(el, [['sin', fmt(s, 3)], ['cos', fmt(c, 3)], ['tan', tn], [t('lab.trig.quadrant'), d % 90 === 0 ? '-' : Math.floor(d / 90) + 1]]);
    goal(el, t, 'trig', d === 150);
  };
  const get = bindRanges(el, ['d'], () => draw());
  draw();
}
