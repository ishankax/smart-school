// Convex lens: move the object and change the focal length; two rays find the image (1/f = 1/u + 1/v).
import { svg, range, bindRanges, fmt, goal, nums } from './index.js';
import { lensImage } from './logic.js';

const K = 5, AX = 110, LX = 200, H = 30; // 1 cm = 5 px; axis y; lens x; object height (px)

export default function optics(el, { t }) {
  el.innerHTML = `<div class="lab-svg" id="pic"></div>
    <div class="lab-row">${range('u', t('lab.optics.object'), 2, 38, 0.5, 25)}${range('f', t('lab.optics.focal'), 5, 15, 0.5, 10)}</div>
    <div class="lab-nums" id="nums" aria-live="polite"></div><p class="lab-goal" id="goal"></p>`;
  const pic = svg('svg', { viewBox: '0 0 400 220', role: 'img', 'aria-label': t('lab.optics.name') });
  const g = svg('g');
  pic.append(svg('line', { x1: 0, y1: AX, x2: 400, y2: AX, stroke: 'var(--line)' }),
    svg('ellipse', { cx: LX, cy: AX, rx: 7, ry: 80, fill: '#bae6fd', stroke: '#0284c7', 'stroke-width': 2 }), g);
  el.querySelector('#pic').append(pic);
  const arrow = (x, h, color, dash) => svg('path', { d: `M${x} ${AX} V${AX - h} m-6 ${h > 0 ? 8 : -8} l6 ${h > 0 ? -8 : 8} 6 ${h > 0 ? 8 : -8}`,
    stroke: color, 'stroke-width': 3, fill: 'none', 'stroke-dasharray': dash ? '5 4' : '' });
  const ray = (pts, dash) => svg('polyline', { points: pts.map((p) => p.join(',')).join(' '), fill: 'none', stroke: '#f59e0b', 'stroke-width': 1.5, 'stroke-dasharray': dash ? '4 4' : '' });
  const draw = () => {
    const { u, f } = get(), { v, m } = lensImage(u, f), ox = LX - u * K, top = AX - H;
    el.querySelector('#u-v').textContent = `${u} cm`;
    el.querySelector('#f-v').textContent = `${f} cm`;
    g.replaceChildren();
    for (const s of [-1, 1]) g.append(svg('circle', { cx: LX + s * f * K, cy: AX, r: 3, fill: 'currentColor' }), svg('circle', { cx: LX + s * 2 * f * K, cy: AX, r: 2, fill: 'var(--soft)' }));
    g.append(arrow(ox, H, 'var(--primary)'));
    // Ray 1: parallel, then through the far focus. Ray 2: straight through the centre.
    const s1 = H / (f * K), s2 = H / (u * K);
    g.append(ray([[ox, top], [LX, top], [400, top + s1 * (400 - LX)]]), ray([[ox, top], [400, top + s2 * (400 - ox)]]));
    let say;
    if (!Number.isFinite(v)) say = t('lab.optics.none');
    else if (v > 0) { g.append(arrow(LX + v * K, H * m, '#dc2626')); say = t('lab.optics.real'); }
    else { // virtual: trace the rays back (dashed) to where they seem to come from
      const ix = LX + v * K, iy = AX - H * m;
      g.append(ray([[LX, top], [ix, iy]], true), ray([[ox, top], [ix, iy]], true), arrow(ix, H * m, '#dc2626', true));
      say = t('lab.optics.virtual');
    }
    nums(el, [[t('lab.optics.image'), Number.isFinite(v) ? `${fmt(v, 1)} cm` : '∞'], [t('lab.optics.mag'), fmt(m)], [t('lab.optics.kind'), say]]);
    goal(el, t, 'optics', Math.abs(m + 1) < 0.03);
  };
  const get = bindRanges(el, ['u', 'f'], () => draw());
  draw();
}
