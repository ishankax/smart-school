// Sets and Venn diagrams: A and B are the multiples of two numbers up to 20; see the intersection and the union.
import { svg, range, bindRanges, goal, nums } from './index.js';
import { multiples } from './logic.js';

export default function venn(el, { t }) {
  el.innerHTML = `<div class="lab-svg" id="pic"></div>
    <div class="lab-row">${range('p', t('lab.venn.a'), 2, 10, 1, 2)}${range('q', t('lab.venn.b'), 2, 10, 1, 3)}</div>
    <div class="lab-nums" id="nums" aria-live="polite"></div><p class="lab-goal" id="goal"></p>`;
  const pic = svg('svg', { viewBox: '0 0 400 220', role: 'img', 'aria-label': t('lab.venn.name') });
  const g = svg('g');
  pic.append(svg('rect', { x: 2, y: 2, width: 396, height: 216, fill: 'none', stroke: 'currentColor' }),
    svg('circle', { cx: 150, cy: 110, r: 90, fill: '#2563eb', opacity: 0.15, stroke: '#2563eb', 'stroke-width': 2 }),
    svg('circle', { cx: 250, cy: 110, r: 90, fill: '#16a34a', opacity: 0.15, stroke: '#16a34a', 'stroke-width': 2 }), g);
  const lbl = (x, y, s, size = 13) => { const e = svg('text', { x, y, 'text-anchor': 'middle', 'font-size': size, 'font-weight': 700 }); e.textContent = s; return e; };
  el.querySelector('#pic').append(pic);
  const draw = () => {
    const { p, q } = get(), A = multiples(p), B = multiples(q);
    el.querySelector('#p-v').textContent = p; el.querySelector('#q-v').textContent = q;
    const both = A.filter((x) => B.includes(x)), onlyA = A.filter((x) => !B.includes(x)), onlyB = B.filter((x) => !A.includes(x));
    const outside = Array.from({ length: 20 }, (_, i) => i + 1).filter((x) => !A.includes(x) && !B.includes(x));
    const place = (xs, cx, cols) => xs.map((x, i) => lbl(cx + ((i % cols) - (cols - 1) / 2) * 24, 60 + Math.floor(i / cols) * 22, x));
    g.replaceChildren(lbl(90, 22, 'A', 16), lbl(310, 22, 'B', 16), ...place(onlyA, 110, 3), ...place(both, 200, 2), ...place(onlyB, 290, 3),
      ...outside.map((x, i) => lbl(i % 2 ? 380 : 18, 30 + Math.floor(i / 2) * 18, x, 10)));
    nums(el, [['n(A)', A.length], ['n(B)', B.length], ['A ∩ B', `{${both.join(', ')}}`], ['n(A ∪ B)', A.length + B.length - both.length]]);
    goal(el, t, 'venn', both.length === 0);
  };
  const get = bindRanges(el, ['p', 'q'], () => draw());
  draw();
}
