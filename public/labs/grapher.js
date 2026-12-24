// Function grapher: a straight line, a quadratic or a cubic, with sliders for the coefficients. Roots shown for quadratics.
import { svg, range, bindRanges, fmt, goal, nums, axes } from './index.js';
import { quadRoots } from './logic.js';

const KINDS = { line: (a, b) => (x) => a * x + b, quad: (a, b, c) => (x) => a * x * x + b * x + c, cubic: (a, b, c) => (x) => a * x ** 3 + b * x + c };

export default function grapher(el, { t }) {
  let kind = 'quad';
  el.innerHTML = `<div class="lab-row">${Object.keys(KINDS).map((k) => `<button class="btn small ghost" data-k="${k}">${t(`lab.grapher.${k}`)}</button>`).join('')}</div>
    <div class="lab-svg" id="pic"></div>
    <div class="lab-row">${range('a', 'a', -3, 3, 0.5, 1)}${range('b', 'b', -6, 6, 1, -2)}${range('c', 'c', -6, 6, 1, -3)}</div>
    <div class="lab-nums" id="nums" aria-live="polite"></div><p class="lab-goal" id="goal"></p>`;
  const pic = svg('svg', { viewBox: '0 0 400 300', role: 'img', 'aria-label': t('lab.grapher.name') });
  const ax = axes(400, 300, [-8, 8], [-6, 6]);
  const curve = svg('path', { fill: 'none', stroke: 'var(--primary)', 'stroke-width': 3 }), dots = svg('g');
  pic.append(ax.g, curve, dots);
  el.querySelector('#pic').append(pic);
  const draw = () => {
    const { a, b, c } = get(), f = KINDS[kind](a, b, c);
    for (const k of ['a', 'b', 'c']) el.querySelector(`#${k}-v`).textContent = get()[k];
    el.querySelector('#c').closest('label').hidden = kind === 'line';
    el.querySelectorAll('[data-k]').forEach((x) => x.classList.toggle('on', x.dataset.k === kind));
    curve.setAttribute('d', ax.path(f));
    const roots = kind === 'quad' ? quadRoots(a, b, c) : kind === 'line' ? quadRoots(0, a, b) : [];
    dots.replaceChildren(...roots.map((r) => svg('circle', { cx: ax.X(r), cy: ax.Y(0), r: 5, fill: '#dc2626' })));
    // Writes terms the usual way: x not 1x, - x not -1x, no 0 terms.
    const term = (k, v, first) => (k === 0 ? '' : `${k < 0 ? (first ? '−' : ' − ') : first ? '' : ' + '}${Math.abs(k) === 1 && v ? '' : Math.abs(k)}${v}`);
    const parts = kind === 'line' ? [[a, 'x'], [b, '']] : [[a, kind === 'quad' ? 'x²' : 'x³'], [b, 'x'], [c, '']];
    const eq = `y = ${parts.filter(([k]) => k !== 0).map(([k, v], i) => term(k, v, i === 0)).join('') || '0'}`;
    nums(el, [[t('lab.grapher.eq'), eq], ...(kind === 'cubic' ? [] : [[t('lab.grapher.roots'), roots.length ? roots.map((r) => fmt(r)).join(', ') : t('lab.grapher.none')]])]);
    goal(el, t, 'grapher', kind === 'quad' && roots.length === 2 && Math.abs(roots[0] + 2) < 1e-9 && Math.abs(roots[1] - 4) < 1e-9);
  };
  const get = bindRanges(el, ['a', 'b', 'c'], () => draw());
  el.querySelectorAll('[data-k]').forEach((x) => (x.onclick = () => { kind = x.dataset.k; draw(); }));
  draw();
}
