// Calculus: the slope of the tangent at a point, and the area under the curve estimated with rectangles.
import { svg, range, bindRanges, fmt, goal, nums, axes } from './index.js';
import { riemann } from './logic.js';

const FNS = { sq: [(x) => x * x, (x) => 2 * x, (b) => b ** 3 / 3, 'y = x²'], sin: [Math.sin, Math.cos, (b) => 1 - Math.cos(b), 'y = sin x'] };

export default function calculus(el, { t }) {
  let fn = 'sq';
  el.innerHTML = `<div class="lab-row">${Object.entries(FNS).map(([k, f]) => `<button class="btn small ghost" data-f="${k}">${f[3]}</button>`).join('')}</div>
    <div class="lab-svg" id="pic"></div>
    <div class="lab-row">${range('x', t('lab.calculus.point'), -2, 3, 0.1, 1)}${range('b', t('lab.calculus.upTo'), 0.5, 3, 0.1, 2)}${range('n', t('lab.calculus.rects'), 1, 200, 1, 4)}</div>
    <div class="lab-nums" id="nums" aria-live="polite"></div><p class="lab-goal" id="goal"></p>`;
  const pic = svg('svg', { viewBox: '0 0 400 300', role: 'img', 'aria-label': t('lab.calculus.name') });
  const ax = axes(400, 300, [-2.5, 3.5], [-2, 8], 1);
  const rects = svg('g'), curve = svg('path', { fill: 'none', stroke: 'var(--primary)', 'stroke-width': 3 });
  const tan = svg('line', { stroke: '#dc2626', 'stroke-width': 2 }), dot = svg('circle', { r: 5, fill: '#dc2626' });
  pic.append(ax.g, rects, curve, tan, dot);
  el.querySelector('#pic').append(pic);
  const draw = () => {
    const { x, b, n } = get(), [f, df, F] = FNS[fn], m = df(x), est = riemann(f, 0, b, n), exact = F(b);
    el.querySelector('#x-v').textContent = fmt(x, 1); el.querySelector('#b-v').textContent = fmt(b, 1); el.querySelector('#n-v').textContent = n;
    el.querySelectorAll('[data-f]').forEach((q) => q.classList.toggle('on', q.dataset.f === fn));
    curve.setAttribute('d', ax.path(f));
    const h = b / n;
    rects.replaceChildren(...Array.from({ length: n }, (_, i) => {
      const y = f(i * h);
      return svg('rect', { x: ax.X(i * h), y: Math.min(ax.Y(y), ax.Y(0)), width: ax.X(h) - ax.X(0), height: Math.abs(ax.Y(y) - ax.Y(0)), fill: '#facc15', opacity: 0.5, stroke: '#ca8a04' });
    }));
    tan.setAttribute('x1', ax.X(x - 1.5)); tan.setAttribute('y1', ax.Y(f(x) - 1.5 * m)); tan.setAttribute('x2', ax.X(x + 1.5)); tan.setAttribute('y2', ax.Y(f(x) + 1.5 * m));
    dot.setAttribute('cx', ax.X(x)); dot.setAttribute('cy', ax.Y(f(x)));
    const err = Math.abs(est - exact) / exact;
    nums(el, [[t('lab.calculus.slope'), fmt(m, 3)], [t('lab.calculus.estimate'), fmt(est, 3)], [t('lab.calculus.exact'), fmt(exact, 3)], [t('lab.calculus.error'), `${fmt(err * 100, 1)}%`]]);
    goal(el, t, 'calculus', err < 0.02);
  };
  const get = bindRanges(el, ['x', 'b', 'n'], () => draw());
  el.querySelectorAll('[data-f]').forEach((q) => (q.onclick = () => { fn = q.dataset.f; draw(); }));
  draw();
}
