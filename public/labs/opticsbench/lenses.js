// Convex and concave lenses: drag the object and the lens along the bench; three rays find the image.
import { svg, range, fmt, nums } from '../index.js';
import { lensImage, describe } from './logic.js';
import { bench, arrow, ray, line, text, mark, tipY, atX, tryThis, kind, toggles, buttons, OBJ, IMG } from './draw.js';
import { handle } from './drag.js';
const AX = 120, K = 5, H = 30, F = 10, LMIN = 12, MAX = 78; // axis y, px per cm, object height (px), |f| cm, bench limits (cm)
export default function lenses(el, { t, met }) {
  const L = (k) => t(`lab.opticsbench.${k}`);
  el.innerHTML = `<div class="lab-row" id="type">${buttons([['convex', L('convexL')], ['concave', L('concaveL')]])}</div>
    <div class="lab-svg" id="pic"></div>
    <div class="lab-row">${range('obo', L('objectPos'), 0, MAX, 0.5, 18)}${range('obl', L('lensPos'), LMIN, MAX, 0.5, 48)}</div>
    <div class="lab-nums" id="nums" aria-live="polite"></div><p class="lab-goal" id="goal"></p>`;
  const pic = bench(t), body = svg('g'), g = svg('g');
  pic.append(line(0, AX, 400, AX, { stroke: 'var(--line)', 'stroke-width': 1.5 }), text(4, AX - 6, L('axis'), { 'text-anchor': 'start', 'font-size': 11 }), body, g);
  el.querySelector('#pic').append(pic);
  const so = el.querySelector('#obo'), sl = el.querySelector('#obl');
  let xo = Number(so.value), xl = Number(sl.value), type = 'convex';
  const tried = [], done = { convex: false, concave: false };
  const setL = (v) => { xl = v; xo = Math.min(xo, xl - 2); draw(); };
  const setO = (v) => { xo = Math.min(v, xl - 2); draw(); };
  // The lens handle goes in first, so the object's handle sits on top where they overlap.
  const lens = handle(pic, { label: L('dragLens'), min: LMIN, max: MAX, step: 0.5, big: 5, get: () => xl, set: setL, fromPoint: (p) => p.x / K, text: (v) => `${v} cm` });
  const obj = handle(pic, { label: L('dragObject'), min: 0, max: MAX, step: 0.5, big: 5, get: () => xo, set: setO, fromPoint: (p) => p.x / K, text: (v) => `${v} cm` });
  so.oninput = () => setO(Number(so.value));
  sl.oninput = () => setL(Number(sl.value));
  const pick = toggles(el.querySelector('#type'), (k) => { type = k; draw(); });
  pick(type);
  const draw = () => {
    so.value = xo; sl.value = xl;
    el.querySelector('#obo-v').textContent = `${xo} cm`;
    el.querySelector('#obl-v').textContent = `${xl} cm`;
    const f = type === 'convex' ? F : -F, u = +(xl - xo).toFixed(2), { v, m } = lensImage(u, f);
    const lx = xl * K, ox = xo * K, top = AX - H, O = [ox, top];
    body.replaceChildren(type === 'convex'
      ? svg('ellipse', { cx: lx, cy: AX, rx: 8, ry: 80, fill: '#bae6fd', stroke: '#0284c7', 'stroke-width': 2 })
      : svg('path', { d: `M${lx - 9} ${AX - 80} H${lx + 9} Q${lx + 2} ${AX} ${lx + 9} ${AX + 80} H${lx - 9} Q${lx - 2} ${AX} ${lx - 9} ${AX - 80} Z`,
        fill: '#bae6fd', stroke: '#0284c7', 'stroke-width': 2 }));
    g.replaceChildren(...[-2, -1, 1, 2].map((s) => mark(lx + s * F * K, AX, Math.abs(s) === 2 ? L('F2') : L('F'))),
      arrow(ox, AX, H, OBJ), text(ox, tipY(AX, H), L('object'), { fill: OBJ, 'font-size': 12 }));
    // Ray 1: parallel, then through the far F (or as if from the near F). Ray 2: straight through the centre.
    // Ray 3: through the near F (or towards the far F), then parallel.
    const fx = lx + f * K, nearF = lx - f * K, hit1 = [lx, top], hit2 = [lx, AX];
    const hit3 = Math.abs(ox - nearF) > 0.5 ? atX(O, [nearF, AX], lx) : null;
    g.append(ray([O, hit1, atX(hit1, [fx, AX], 400)]), ray([O, hit2, atX(O, hit2, 400)]));
    if (hit3 && Math.abs(hit3[1] - AX) < 400) g.append(ray([O, hit3, [400, hit3[1]]]));
    const finite = Number.isFinite(v);
    let say = L('none');
    if (finite) {
      const ix = lx + v * K, iy = AX - H * m, dz = describe(v, m);
      if (v < 0) for (const h of [hit1, hit2, hit3].filter(Boolean)) if (Math.abs(h[1] - AX) < 400) g.append(ray([h, [ix, iy]], true));
      g.append(arrow(ix, AX, H * m, IMG, v < 0), text(ix, tipY(AX, H * m), L('image'), { fill: IMG, 'font-size': 12 }));
      say = kind(t, dz);
      if (type === 'convex' && !dz.real && dz.size === 'larger') done.convex = true;
      if (type === 'concave' && !dz.real && dz.upright && dz.size === 'smaller' && tried.every((w) => Math.abs(w - u) >= 3)) tried.push(u);
      if (tried.length >= 3) done.concave = true;
    }
    const ok = done[type];
    tryThis(el, t, type === 'convex' ? 'lab.opticsbench.goalConvex' : 'lab.opticsbench.goalConcave', ok);
    if (done.convex && done.concave) met();
    lens.place(lx, AX, 56, 190, [LMIN, MAX]);
    obj.place(ox, AX - H / 2, 56, 72, [0, xl - 2]);
    const rows = [[L('u'), `${u} cm`], [L('focal'), `${f} cm`], [L('v'), finite ? `${fmt(v, 1)} cm` : '∞'], [L('m'), finite ? fmt(m) : '∞'], [L('kind'), say]];
    if (type === 'concave') rows.push([t('lab.opticsbench.tried', { n: Math.min(tried.length, 3) }), '']);
    nums(el, rows);
  };
  draw();
}
