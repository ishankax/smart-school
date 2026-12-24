// Float or sink: drop an object into a liquid. It floats if it is less dense, with density(object)/density(liquid) of it under.
import { svg, fmt, goal, nums } from './index.js';
import { floats } from './logic.js';

const OBJ = [['cork', 0.24, '#d6a46a'], ['wood', 0.6, '#a16207'], ['ice', 0.92, '#e0f2fe'], ['plastic', 1.4, '#a855f7'], ['iron', 7.87, '#6b7280']];
const LIQ = [['oil', 0.8, '#fde68a'], ['water', 1.0, '#93c5fd'], ['salt', 1.2, '#a5f3fc'], ['mercury', 13.6, '#cbd5e1']];

export default function density(el, { t }) {
  let o = OBJ[2], l = LIQ[1];
  const btns = (list, key) => list.map(([k, d], i) => `<button class="btn small ghost" data-${key}="${i}">${t(`lab.density.${k}`)} (${d})</button>`).join('');
  el.innerHTML = `<div class="lab-svg narrow" id="pic"></div>
    <p class="small soft">${t('lab.density.objects')}</p><div class="lab-row">${btns(OBJ, 'o')}</div>
    <p class="small soft">${t('lab.density.liquids')}</p><div class="lab-row">${btns(LIQ, 'l')}</div>
    <div class="lab-nums" id="nums" aria-live="polite"></div><p class="lab-goal" id="goal"></p>`;
  const pic = svg('svg', { viewBox: '0 0 240 220', role: 'img', 'aria-label': t('lab.density.name') });
  const liquid = svg('rect', { x: 32, y: 70, width: 176, height: 138 });
  const block = svg('rect', { x: 95, width: 50, height: 50, rx: 4, stroke: 'currentColor', 'stroke-width': 2 });
  pic.append(liquid, block, svg('path', { d: 'M30 30 V210 H210 V30', fill: 'none', stroke: 'currentColor', 'stroke-width': 4 }));
  el.querySelector('#pic').append(pic);
  const draw = () => {
    const under = floats(o[1], l[1]);
    liquid.setAttribute('fill', l[2]); block.setAttribute('fill', o[2]);
    block.setAttribute('y', under === null ? 158 : 70 - 50 * (1 - under)); // surface at y = 70; the tank floor at 208
    el.querySelectorAll('[data-o]').forEach((b) => b.classList.toggle('on', OBJ[b.dataset.o] === o));
    el.querySelectorAll('[data-l]').forEach((b) => b.classList.toggle('on', LIQ[b.dataset.l] === l));
    nums(el, [[t('lab.density.result'), under === null ? t('lab.density.sinks') : t('lab.density.floatsPct', { n: fmt(under * 100, 0) })]]);
    goal(el, t, 'density', o[0] === 'ice' && under === null);
  };
  el.querySelectorAll('[data-o]').forEach((b) => (b.onclick = () => { o = OBJ[b.dataset.o]; draw(); }));
  el.querySelectorAll('[data-l]').forEach((b) => (b.onclick = () => { l = LIQ[b.dataset.l]; draw(); }));
  draw();
}
