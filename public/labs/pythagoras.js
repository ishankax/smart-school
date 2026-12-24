// Pythagoras: a right-angled triangle with a square on each side; the two small squares add up to the big one.
import { svg, range, bindRanges, fmt, goal, nums } from './index.js';

export default function pythagoras(el, { t }) {
  el.innerHTML = `<div class="lab-svg" id="pic"></div>
    <div class="lab-row">${range('a', 'a', 1, 12, 1, 3)}${range('b', 'b', 1, 12, 1, 4)}</div>
    <div class="lab-nums" id="nums" aria-live="polite"></div><p class="lab-goal" id="goal"></p>`;
  const pic = svg('svg', { viewBox: '0 -110 400 390', role: 'img', 'aria-label': t('lab.pythagoras.name') });
  const g = svg('g');
  pic.append(g);
  el.querySelector('#pic').append(pic);
  const draw = () => {
    const { a, b } = get(), c = Math.hypot(a, b), k = 120 / Math.max(a, b); // pixels per unit
    el.querySelector('#a-v').textContent = a; el.querySelector('#b-v').textContent = b;
    const O = [140, 140], A = [140 + a * k, 140], B = [140, 140 - b * k];
    const sq = (p, q, col) => { // square on the outside of side p-q
      const dx = q[0] - p[0], dy = q[1] - p[1];
      return svg('path', { d: `M${p} L${q} L${q[0] + dy},${q[1] - dx} L${p[0] + dy},${p[1] - dx} Z`, fill: col, opacity: 0.35, stroke: col, 'stroke-width': 2 });
    };
    g.replaceChildren(sq(A, O, '#2563eb'), sq(O, B, '#16a34a'), sq(B, A, '#dc2626'),
      svg('path', { d: `M${O} L${A} L${B} Z`, fill: 'var(--card)', stroke: 'currentColor', 'stroke-width': 3 }),
      svg('path', { d: `M${O[0] + 12},${O[1]} V${O[1] - 12} H${O[0]}`, fill: 'none', stroke: 'currentColor' }));
    const whole = Number.isInteger(Math.round(c * 1e9) / 1e9);
    nums(el, [['a²', a * a], ['b²', b * b], ['a² + b²', a * a + b * b], ['c', fmt(c, 3)], ['c²', fmt(c * c, 2)]]);
    goal(el, t, 'pythagoras', whole && !(a * b === 12 && a + b === 7));
  };
  const get = bindRanges(el, ['a', 'b'], () => draw());
  draw();
}
