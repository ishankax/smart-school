// Chemistry lab apparatus drawn in SVG: test tube, beaker, conical flask, burette, Bunsen burner, nichrome loop.
import { svg } from '../index.js';
const glass = { fill: 'none', stroke: 'currentColor', 'stroke-width': 2.5, 'stroke-linejoin': 'round' };
export const label = (x, y, text, size = 10, anchor = 'middle') => {
  const n = svg('text', { x, y, 'text-anchor': anchor, 'font-size': size, fill: 'currentColor' });
  n.textContent = text;
  return n;
};
// Test tube with its liquid filled to `level` (0..1 of the height). Returns { g, liquid, set(level, colour) }.
export function tube(x, y, w, h, level = 0.5) {
  const g = svg('g'), r = w / 2, liquid = svg('path', { class: 'chem-liq' });
  const set = (lv, colour) => {
    const top = y + (h - r) * (1 - lv);
    liquid.setAttribute('d', `M${x + 2} ${top} V${y + h - r} a${r - 2} ${r - 2} 0 0 0 ${w - 4} 0 V${top} Z`);
    if (colour) liquid.setAttribute('fill', colour);
  };
  set(level);
  g.append(liquid, svg('path', { ...glass, d: `M${x - 3} ${y} H${x} V${y + h - r} a${r} ${r} 0 0 0 ${w} 0 V${y} H${x + w + 3}` }));
  return { g, liquid, set };
}
// Beaker with a lip and cm3 marks. set(level, colour) as for tube.
export function beaker(x, y, w, h) {
  const g = svg('g'), liquid = svg('path', { class: 'chem-liq' });
  const set = (lv, colour) => {
    liquid.setAttribute('d', `M${x + 2} ${y + h - 2 - (h - 12) * lv} V${y + h - 2} H${x + w - 2} V${y + h - 2 - (h - 12) * lv} Z`);
    if (colour) liquid.setAttribute('fill', colour);
  };
  g.append(liquid, svg('path', { ...glass, d: `M${x - 5} ${y - 3} L${x} ${y + 3} V${y + h} H${x + w} V${y}` }));
  for (let i = 1; i <= 4; i++) g.append(svg('line', { x1: x + w - 12, x2: x + w, y1: y + h - (h * i) / 5, y2: y + h - (h * i) / 5, stroke: 'currentColor', 'stroke-width': 1 }));
  return { g, liquid, set };
}
// Conical flask: neck centred on cx. set(level, colour) fills the cone from the base.
export function flask(cx, top, neckH = 26, bodyH = 64, base = 120) {
  const g = svg('g'), liquid = svg('path', { class: 'chem-liq' }), nw = 14, by = top + neckH + bodyH;
  const halfAt = (yy) => nw + ((base / 2 - nw) * (yy - top - neckH)) / bodyH;
  const set = (lv, colour) => {
    const yy = by - 2 - (bodyH - 4) * lv, a = halfAt(yy) - 2, b = base / 2 - 3;
    liquid.setAttribute('d', `M${cx - a} ${yy} L${cx - b} ${by - 2} H${cx + b} L${cx + a} ${yy} Z`);
    if (colour) liquid.setAttribute('fill', colour);
  };
  g.append(liquid, svg('path', { ...glass, d: `M${cx - nw} ${top} V${top + neckH} L${cx - base / 2} ${by} H${cx + base / 2} L${cx + nw} ${top + neckH} V${top}` }));
  return { g, liquid, set };
}
// Burette: 0.00 at y0, 50.00 at y0 + 50 * px; set(readingCm3) moves the solution's top (the meniscus).
export function burette(x, y0, px = 4, w = 16) {
  const g = svg('g'), liquid = svg('rect', { x: x + 2, width: w - 4, class: 'chem-liq', fill: '#dbeafe' });
  const bottom = y0 + 50 * px, menis = svg('path', { fill: 'none', stroke: '#1e3a8a', 'stroke-width': 1.5 });
  g.append(liquid, menis, svg('path', { ...glass, d: `M${x} ${y0 - 14} V${bottom + 8} L${x + w / 2 - 3} ${bottom + 16} M${x + w} ${y0 - 14} V${bottom + 8} L${x + w / 2 + 3} ${bottom + 16}` }));
  for (let v = 0; v <= 50; v++) {
    const yy = y0 + v * px, big = v % 5 === 0;
    g.append(svg('line', { x1: x, x2: x + (big ? 8 : 4), y1: yy, y2: yy, stroke: 'currentColor', 'stroke-width': big ? 1.2 : 0.6 }));
    if (big) g.append(label(x - 3, yy + 3, String(v), 9, 'end'));
  }
  // Tap and jet.
  g.append(svg('rect', { x: x + w / 2 - 3, y: bottom + 16, width: 6, height: 16, fill: 'none', stroke: 'currentColor', 'stroke-width': 2 }),
    svg('rect', { x: x - 6, y: bottom + 20, width: w + 12, height: 7, rx: 3, fill: '#64748b' }),
    svg('path', { d: `M${x + w / 2 - 1.5} ${bottom + 32} V${bottom + 42} h3 V${bottom + 32}`, fill: 'currentColor' }));
  const set = (r) => {
    const yy = y0 + Math.min(50, r) * px;
    liquid.setAttribute('y', yy); liquid.setAttribute('height', Math.max(0, bottom + 8 - yy));
    menis.setAttribute('d', `M${x + 2} ${yy - 1.5} Q${x + w / 2} ${yy + 3} ${x + w - 2} ${yy - 1.5}`);
  };
  return { g, set, bottom };
}
// Magnified burette scale around the reading: 0.1 cm3 marks, the meniscus on the middle line. set(r) redraws.
export function zoom(x, y, w, h, span = 3) {
  const g = svg('g'), marks = svg('g'), text = label(x + w / 2, y + h + 16, '', 13);
  g.append(svg('rect', { x, y, width: w, height: h, rx: 8, fill: 'var(--card)', stroke: 'currentColor', 'stroke-width': 1.5 }), marks,
    svg('line', { x1: x + 4, x2: x + 40, y1: y + h / 2, y2: y + h / 2, stroke: '#2563eb', 'stroke-dasharray': '3 3' }), text);
  const set = (r, txt) => {
    marks.replaceChildren();
    const per = h / span;
    for (let i = Math.ceil((r - span / 2) * 10); i <= Math.floor((r + span / 2) * 10); i++) {
      const v = i / 10, yy = y + h / 2 + (v - r) * per;
      if (v < 0 || v > 50 || yy < y + 2 || yy > y + h - 2) continue;
      const big = i % 10 === 0, mid = i % 5 === 0;
      marks.append(svg('line', { x1: x + 8, x2: x + 8 + (big ? 30 : mid ? 20 : 12), y1: yy, y2: yy, stroke: 'currentColor', 'stroke-width': big ? 1.5 : 0.8 }));
      if (big) marks.append(label(x + 44, yy + 4, String(v), 12, 'start'));
    }
    marks.append(svg('path', { d: `M${x + 4} ${y + h / 2 - 4} Q${x + 22} ${y + h / 2 + 6} ${x + 40} ${y + h / 2 - 4}`, fill: 'none', stroke: '#1e3a8a', 'stroke-width': 2 }));
    text.textContent = txt;
  };
  return { g, set };
}
// Bunsen burner with its flame. paint(hex) colours the outer flame (null = the pale blue flame of the burner alone).
export function bunsen(cx, baseY) {
  const g = svg('g'), flame = svg('g', { class: 'chem-flame' });
  const outer = svg('path', { d: `M${cx} ${baseY - 150} C${cx + 26} ${baseY - 110} ${cx + 22} ${baseY - 84} ${cx} ${baseY - 78} C${cx - 22} ${baseY - 84} ${cx - 26} ${baseY - 110} ${cx} ${baseY - 150} Z` });
  const inner = svg('path', { d: `M${cx} ${baseY - 112} C${cx + 9} ${baseY - 96} ${cx + 8} ${baseY - 84} ${cx} ${baseY - 80} C${cx - 8} ${baseY - 84} ${cx - 9} ${baseY - 96} ${cx} ${baseY - 112} Z`, fill: '#3b82f6', opacity: 0.85 });
  flame.append(outer, inner);
  g.append(flame, svg('rect', { x: cx - 8, y: baseY - 78, width: 16, height: 62, fill: '#94a3b8', stroke: 'currentColor', 'stroke-width': 1.5 }),
    svg('rect', { x: cx - 4, y: baseY - 34, width: 8, height: 8, fill: 'currentColor' }),
    svg('path', { d: `M${cx - 34} ${baseY} h68 l-8 -16 h-52 Z`, fill: '#64748b', stroke: 'currentColor', 'stroke-width': 1.5 }));
  const paint = (hex) => {
    outer.setAttribute('fill', hex || '#93c5fd');
    outer.setAttribute('opacity', hex ? 0.95 : 0.45);
  };
  paint(null);
  return { g, flame, paint };
}
// Nichrome loop on a handle; the loop end sits at (x, y). wet(hex) shows a drop of salt solution on it.
export function loop(x, y) {
  const g = svg('g'), drop = svg('circle', { cx: x, cy: y, r: 4, fill: 'none' });
  g.append(svg('line', { x1: x, y1: y, x2: x + 90, y2: y + 40, stroke: '#a8a29e', 'stroke-width': 2 }),
    svg('circle', { cx: x, cy: y, r: 5, fill: 'none', stroke: '#a8a29e', 'stroke-width': 2 }), drop,
    svg('line', { x1: x + 90, y1: y + 40, x2: x + 130, y2: y + 58, stroke: '#78350f', 'stroke-width': 8, 'stroke-linecap': 'round' }));
  const wet = (hex) => drop.setAttribute('fill', hex || 'none');
  return { g, wet };
}
