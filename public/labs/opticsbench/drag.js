// Drag handles for the optics bench: a transparent hit area (at least 44 px on a phone) over the object, lens, mirror
// or torch. Pointer drag with setPointerCapture, plus role=slider with the arrow keys (Shift for big steps), so it also
// works without dragging. The handle is created once and only moved, so keyboard focus survives a redraw.
import { svg } from '../index.js';
export function handle(pic, { label, min, max, step, big = step * 10, get, set, fromPoint, dir = 1, text = String }) {
  const hit = svg('rect', { class: 'ob-hit', tabindex: 0, role: 'slider', 'aria-label': label, rx: 8 });
  let lo = min, hi = max;
  const clamp = (v) => Math.min(hi, Math.max(lo, +(Math.round(v / step) * step).toFixed(2)));
  const point = (e) => new DOMPoint(e.clientX, e.clientY).matrixTransform(pic.getScreenCTM().inverse());
  hit.addEventListener('pointerdown', (e) => { e.preventDefault(); hit.setPointerCapture(e.pointerId); hit.focus(); hit.classList.add('held'); });
  hit.addEventListener('pointermove', (e) => { if (hit.hasPointerCapture(e.pointerId)) set(clamp(fromPoint(point(e)))); });
  const drop = () => hit.classList.remove('held');
  hit.addEventListener('pointerup', drop);
  hit.addEventListener('pointercancel', drop);
  hit.addEventListener('keydown', (e) => {
    const s = e.shiftKey ? big : step;
    const by = { ArrowRight: s * dir, ArrowUp: s * dir, ArrowLeft: -s * dir, ArrowDown: -s * dir }[e.key];
    if (by !== undefined) set(clamp(get() + by));
    else if (e.key === 'Home') set(lo);
    else if (e.key === 'End') set(hi);
    else return;
    e.preventDefault();
  });
  pic.append(hit);
  return {
    hit,
    clamp,
    // Move the hit area (centre x, y; size w x h) and refresh the slider state; lo/hi may change with the set-up.
    place(x, y, w, h, limits) {
      if (limits) [lo, hi] = limits;
      Object.entries({ x: x - w / 2, y: y - h / 2, width: w, height: h }).forEach(([k, v]) => hit.setAttribute(k, +v.toFixed(1)));
      const v = get();
      hit.setAttribute('aria-valuemin', lo); hit.setAttribute('aria-valuemax', hi);
      hit.setAttribute('aria-valuenow', v); hit.setAttribute('aria-valuetext', text(v));
    },
  };
}
