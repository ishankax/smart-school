// Build an atom: protons choose the element, neutrons the isotope, electrons the charge; electrons fill shells 2, 8, 8, 2.
import { svg, range, bindRanges, goal, nums } from './index.js';
import { ELEMENTS, shells } from './logic.js';

export default function atom(el, { t }) {
  el.innerHTML = `<div class="lab-svg narrow" id="pic"></div>
    <div class="lab-row">${range('p', t('lab.atom.protons'), 1, 20, 1, 3)}${range('n', t('lab.atom.neutrons'), 0, 24, 1, 4)}${range('e', t('lab.atom.electrons'), 0, 20, 1, 3)}</div>
    <div class="lab-nums" id="nums" aria-live="polite"></div><p class="lab-goal" id="goal"></p>`;
  const pic = svg('svg', { viewBox: '0 0 240 240', role: 'img', 'aria-label': t('lab.atom.name') });
  const g = svg('g');
  pic.append(g);
  el.querySelector('#pic').append(pic);
  const draw = () => {
    const { p, n, e } = get(), elx = ELEMENTS[p - 1], sh = shells(e), q = p - e;
    for (const k of ['p', 'n', 'e']) el.querySelector(`#${k}-v`).textContent = get()[k];
    g.replaceChildren();
    sh.forEach((count, i) => {
      const r = 42 + i * 24;
      g.append(svg('circle', { cx: 120, cy: 120, r, fill: 'none', stroke: 'var(--line)', 'stroke-width': 2 }));
      for (let k = 0; k < count; k++) {
        const a = (2 * Math.PI * k) / count - Math.PI / 2;
        g.append(svg('circle', { cx: 120 + r * Math.cos(a), cy: 120 + r * Math.sin(a), r: 5, fill: '#2563eb' }));
      }
    });
    // Nucleus: protons (red) and neutrons (grey) packed in a small spiral.
    for (let k = 0; k < p + n; k++) {
      const a = k * 2.4, d = 3.2 * Math.sqrt(k);
      g.append(svg('circle', { cx: 120 + d * Math.cos(a), cy: 120 + d * Math.sin(a), r: 4.5, fill: (k < 2 * Math.min(p, n) ? k % 2 === 0 : p > n) ? '#dc2626' : '#9ca3af' }));
    }
    const charge = q === 0 ? t('lab.atom.neutral') : `${Math.abs(q)}${q > 0 ? '+' : '−'}`;
    nums(el, [[t('lab.atom.element'), `${t(`lab.el.${elx.sym}`)} (${elx.sym})`], [t('lab.atom.massNo'), p + n], [t('lab.atom.charge'), charge],
      [t('lab.atom.shells'), sh.join(', ') || '0'], [t('lab.atom.isotope'), t(n === elx.n ? 'lab.atom.common' : 'lab.atom.rare')]]);
    goal(el, t, 'atom', p === 6 && n === 6 && e === 6);
  };
  const get = bindRanges(el, ['p', 'n', 'e'], () => draw());
  draw();
}
