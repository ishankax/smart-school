// Concave and convex mirrors: drag the object along the principal axis; three standard rays find the image.
import { svg, range, fmt, nums } from '../index.js';
import { mirrorImage, describe } from './logic.js';
import { bench, arrow, ray, line, text, mark, tipY, atX, tryThis, kind, toggles, buttons, OBJ, IMG } from './draw.js';
import { handle } from './drag.js';
const P = 270, AX = 125, K = 6, H = 30, F = 10; // pole x, axis y, px per cm, object height (px), |f| in cm
export default function mirrors(el, { t, met }) {
  const L = (k) => t(`lab.opticsbench.${k}`);
  el.innerHTML = `<div class="lab-row" id="type">${buttons([['concave', L('concaveM')], ['convex', L('convexM')]])}</div>
    <div class="lab-svg" id="pic"></div>
    <div class="lab-row">${range('obu', L('u'), 3, 40, 0.5, 30)}</div>
    <div class="lab-nums" id="nums" aria-live="polite"></div><p class="lab-goal" id="goal"></p>`;
  const pic = bench(t), shape = svg('path', { fill: 'none', stroke: '#64748b', 'stroke-width': 4 }), back = svg('path', { fill: 'none', stroke: '#64748b', 'stroke-width': 10, opacity: 0.25 }), g = svg('g');
  pic.append(line(0, AX, 400, AX, { stroke: 'var(--line)', 'stroke-width': 1.5 }), text(4, AX - 6, L('axis'), { 'text-anchor': 'start', 'font-size': 11 }), back, shape, g);
  el.querySelector('#pic').append(pic);
  const slider = el.querySelector('#obu');
  let u = Number(slider.value), type = 'concave';
  const set = (v) => { u = v; slider.value = v; draw(); };
  const obj = handle(pic, { label: L('dragObject'), min: 3, max: 40, step: 0.5, big: 5, dir: -1, get: () => u, set,
    fromPoint: (p) => (P - p.x) / K, text: (v) => `${v} cm` });
  slider.oninput = () => set(Number(slider.value));
  const pick = toggles(el.querySelector('#type'), (k) => { type = k; draw(); });
  pick(type);
  const draw = () => {
    const f = type === 'concave' ? F : -F, { v, m } = mirrorImage(u, f), ox = P - u * K, top = AX - H, fx = P - f * K, cx = P - 2 * f * K;
    // The mirror: an arc of radius 2f about C; the dull back side is drawn wide and pale.
    const R = 2 * F * K, sag = R - Math.sqrt(R * R - 75 * 75), ex = type === 'concave' ? P - sag : P + sag;
    const d = `M${ex} ${AX - 75} Q${2 * P - ex} ${AX} ${ex} ${AX + 75}`;
    shape.setAttribute('d', d);
    back.setAttribute('d', d); back.setAttribute('transform', 'translate(6 0)');
    el.querySelector('#obu-v').textContent = `${u} cm`;
    g.replaceChildren(mark(fx, AX, L('F')), mark(cx, AX, L('C')), arrow(ox, AX, H, OBJ), text(ox, tipY(AX, H), L('object'), { fill: OBJ, 'font-size': 12 }));
    const O = [ox, top], hit1 = [P, top], hit3 = [P, AX];
    // Ray 1 comes in parallel and leaves through F (concave) or as if from F (convex).
    // Ray 2 heads for F (or towards F behind a convex mirror) and leaves parallel. Ray 3 hits the pole and leaves symmetrically.
    const hit2 = Math.abs(ox - fx) > 0.5 ? atX(O, [fx, AX], P) : null;
    const out1 = atX(hit1, [fx, AX], 0), out3 = atX(hit3, [ox, AX + H], 0);
    g.append(ray([O, hit1, out1]), ray([O, hit3, out3]));
    if (hit2 && Math.abs(hit2[1] - AX) < 400) g.append(ray([O, hit2, [0, hit2[1]]]));
    const finite = Number.isFinite(v);
    let say = L('none');
    if (finite) {
      const ix = P - v * K, iy = AX - H * m, dz = describe(v, m);
      if (v < 0) { // virtual: trace the reflected rays back behind the mirror
        for (const h of [hit1, hit3, hit2].filter(Boolean)) if (Math.abs(h[1] - AX) < 400) g.append(ray([h, [ix, iy]], true));
      }
      g.append(arrow(ix, AX, H * m, IMG, v < 0), text(ix, AX + (m < 0 ? -H * m + 16 : 32), L('image'), { fill: IMG, 'font-size': 12 }));
      say = kind(t, dz);
      const ok = type === 'concave' && dz.real && dz.size === 'same';
      tryThis(el, t, 'lab.opticsbench.mirrors.goal', ok);
      if (ok) met();
    } else tryThis(el, t, 'lab.opticsbench.mirrors.goal', false);
    obj.place(ox, AX - H / 2, 56, 72);
    nums(el, [[L('u'), `${u} cm`], [L('focal'), `${f} cm`], [L('v'), finite ? `${fmt(v, 1)} cm` : '∞'], [L('m'), finite ? fmt(m) : '∞'], [L('kind'), say]]);
  };
  draw();
}
