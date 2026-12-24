// Electronics workbench board: a 5 x 4 grid of nodes, a parts palette, and tap or Enter on an edge to place a part.
// Parts are drawn with school circuit symbols; current flow shows as moving dots (a static arrow with calm()).
import { svg, calm, fmt } from '../index.js';
import { TOOLS, RESISTORS } from './logic.js';
const COLS = 5, ROWS = 4, GAP = 80, M = 20, X = (i) => M + i * GAP, Y = (j) => M + j * GAP;
const xy = (id) => id.split(',').map(Number);
export const EDGES = [];
for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS - 1; i++) EDGES.push([`${i},${j}`, `${i + 1},${j}`]);
for (let i = 0; i < COLS; i++) for (let j = 0; j < ROWS - 1; j++) EDGES.push([`${i},${j}`, `${i},${j + 1}`]);
const at = (parts, [p, q]) => parts.findIndex((x) => (x.a === p && x.b === q) || (x.a === q && x.b === p));
const FLIP = new Set(['cell', 'battery', 'led', 'ammeter', 'voltmeter']);
// One tap with a tool on an edge: same kind acts on the part, another kind replaces it, the eraser removes it.
export function edit(parts, edge, tool, r = 10) {
  const k = at(parts, edge), cur = parts[k], out = parts.slice();
  if (tool === 'eraser') { if (k >= 0) out.splice(k, 1); return out; }
  if (cur && cur.kind === tool) {
    if (tool === 'switch') out[k] = { ...cur, on: !cur.on };
    else if (tool === 'resistor') out[k] = { ...cur, r: RESISTORS[(RESISTORS.indexOf(cur.r) + 1) % RESISTORS.length] };
    else if (FLIP.has(tool)) out[k] = { ...cur, a: cur.b, b: cur.a };
    return out;
  }
  const part = { kind: tool, a: cur ? cur.a : edge[0], b: cur ? cur.b : edge[1], ...(tool === 'switch' ? { on: false } : {}), ...(tool === 'resistor' ? { r } : {}) };
  if (k >= 0) out[k] = part; else out.push(part);
  return out;
}
const ln = (x1, y1, x2, y2, w = 3, stroke = 'currentColor') => svg('line', { x1, y1, x2, y2, stroke, 'stroke-width': w, 'stroke-linecap': 'round' });
const leads = (h) => [ln(-40, 0, -h, 0), ln(h, 0, 40, 0)];
const plus = (x, y) => svg('path', { d: `M${x - 4} ${y}h8M${x} ${y - 4}v8`, stroke: 'currentColor', 'stroke-width': 2 });
const ring = (r) => svg('circle', { cx: 0, cy: 0, r, fill: 'var(--card)', stroke: 'currentColor', 'stroke-width': 3 });
// Symbols in local coordinates: the a (+) end at x = -40, the b end at x = +40.
const SYMBOL = {
  wire: () => [ln(-40, 0, 40, 0)],
  cell: () => [...leads(4), ln(-4, -14, -4, 14), ln(4, -7, 4, 7, 6), plus(-16, -14)],
  battery: () => [ln(-40, 0, -16, 0), ln(-11, 0, -3, 0), ln(2, 0, 10, 0), ln(15, 0, 40, 0),
    ...[-16, -3, 10].flatMap((x) => [ln(x, -12, x, 12), ln(x + 5, -6, x + 5, 6, 5)]), plus(-28, -14)],
  switch: (p) => [ln(-40, 0, -14, 0), ln(14, 0, 40, 0), ln(-14, 0, p.on ? 14 : 10, p.on ? 0 : -18),
    svg('circle', { cx: -14, cy: 0, r: 3.5, fill: 'var(--card)', stroke: 'currentColor', 'stroke-width': 2 }),
    svg('circle', { cx: 14, cy: 0, r: 3.5, fill: 'var(--card)', stroke: 'currentColor', 'stroke-width': 2 })],
  bulb: (p, lit) => [...leads(14), ...(lit > 0.02 ? [svg('circle', { cx: 0, cy: 0, r: 26, fill: '#fde047', opacity: (0.6 * lit).toFixed(2) })] : []),
    svg('circle', { cx: 0, cy: 0, r: 14, fill: 'var(--card)' }), svg('circle', { cx: 0, cy: 0, r: 14, fill: lit > 0.02 ? `rgba(250,204,21,${(0.3 + 0.7 * lit).toFixed(2)})` : 'var(--card)', stroke: 'currentColor', 'stroke-width': 3 }),
    svg('path', { d: 'M-9.9 -9.9L9.9 9.9M9.9 -9.9L-9.9 9.9', stroke: 'currentColor', 'stroke-width': 2 })],
  resistor: () => [...leads(18), svg('rect', { x: -18, y: -8, width: 36, height: 16, fill: 'var(--card)', stroke: 'currentColor', 'stroke-width': 3 })],
  led: (p, lit, burnt) => {
    const glow = lit > 0.02 ? '#dc2626' : 'currentColor', arrow = (x) => `M${x} -13l8 -10m0 0l-5 1m5 -1l-1 5`;
    return [ln(-40, 0, -9, 0), ln(9, 0, 40, 0), ...(lit > 0.02 ? [svg('circle', { cx: 0, cy: 0, r: 20, fill: '#fca5a5', opacity: (0.6 * lit).toFixed(2) })] : []),
      svg('path', { d: 'M-9 -10L-9 10L9 0Z', fill: lit > 0.02 ? '#ef4444' : 'var(--card)', stroke: 'currentColor', 'stroke-width': 2.5, 'stroke-linejoin': 'round' }),
      ln(9, -10, 9, 10), svg('path', { d: `${arrow(0)}${arrow(8)}`, fill: 'none', stroke: glow, 'stroke-width': 2 }), plus(-24, -12),
      ...(burnt ? [svg('path', { d: 'M-14 -14L14 14M14 -14L-14 14', stroke: 'var(--danger)', 'stroke-width': 4 })] : [])];
  },
  ammeter: () => [...leads(16), ring(16), plus(-28, -12)],
  voltmeter: () => [...leads(16), ring(16), plus(-28, -12)],
};
const label = (x, y, s, anchor = 'middle', size = 12) => {
  const tx = svg('text', { x, y, 'text-anchor': anchor, 'font-size': size, 'font-weight': 700, fill: 'currentColor', stroke: 'var(--card)', 'stroke-width': 3, 'paint-order': 'stroke' });
  tx.textContent = s;
  return tx;
};
export function board(host, { t, get, set }) {
  let tool = 'wire', r = 10;
  const T = (k, v) => t(`lab.electronics.${k}`, v);
  host.innerHTML = `<div class="lab-svg" id="el-pic"></div>
    <div class="lab-row el-tools" role="group" aria-label="${T('parts')}">${TOOLS.map((k) =>
      `<button type="button" class="btn small ghost" data-tool="${k}">${T(`part.${k}`)}</button>`).join('')}
      <label class="el-val">${T('value')} <select id="el-r">${RESISTORS.map((v) => `<option value="${v}"${v === r ? ' selected' : ''}>${v} Ω</option>`).join('')}</select></label></div>`;
  const pic = svg('svg', { viewBox: `0 0 ${X(COLS - 1) + M} ${Y(ROWS - 1) + M}`, role: 'group', 'aria-label': T('board') });
  host.querySelector('#el-pic').append(pic);
  const layer = svg('g'), hits = svg('g');
  pic.append(layer, hits);
  const name = (p) => (p ? `${T(`part.${p.kind}`)}${p.kind === 'switch' ? ` (${T(p.on ? 'closed' : 'open')})` : ''}${p.kind === 'resistor' ? ` ${p.r} Ω` : ''}` : T('empty'));
  // Hit areas (48 units across, about 44 px on a 390 px phone) are made once, so keyboard focus stays put while the drawing under them is rebuilt.
  const hit = EDGES.map((edge) => {
    const [[x1, y1], [x2, y2]] = edge.map(xy), across = y1 === y2, w = across ? GAP - 28 : 48, ht = across ? 48 : GAP - 28;
    const h = svg('rect', { x: (X(x1) + X(x2) - w) / 2, y: (Y(y1) + Y(y2) - ht) / 2, width: w, height: ht, rx: 8, fill: 'transparent',
      class: 'el-hit', tabindex: 0, role: 'button', style: 'cursor:pointer' });
    h.onclick = () => set(edit(get(), edge, tool, r));
    h.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); h.onclick(); } };
    hits.append(h);
    return h;
  });
  const pick = (k) => {
    tool = k;
    host.querySelectorAll('[data-tool]').forEach((b) => { b.classList.toggle('on', b.dataset.tool === k); b.setAttribute('aria-pressed', b.dataset.tool === k); });
  };
  host.querySelectorAll('[data-tool]').forEach((b) => (b.onclick = () => pick(b.dataset.tool)));
  host.querySelector('#el-r').onchange = (e) => { r = Number(e.target.value); pick('resistor'); };
  pick(tool);
  // Moving dots stop while the board is off screen.
  if (typeof IntersectionObserver !== 'undefined') new IntersectionObserver(([e]) => pic.classList.toggle('el-paused', !e.isIntersecting)).observe(pic);
  const draw = (parts, res) => {
    const nodes = [], flows = [], syms = [], labels = [], still = calm();
    for (let i = 0; i < COLS; i++) for (let j = 0; j < ROWS; j++) nodes.push(svg('circle', { cx: X(i), cy: Y(j), r: 4, fill: 'var(--soft)' }));
    parts.forEach((p, k) => {
      const [ax, ay] = xy(p.a), [bx, by] = xy(p.b), mx = (X(ax) + X(bx)) / 2, my = (Y(ay) + Y(by)) / 2;
      const deg = Math.round((Math.atan2(by - ay, bx - ax) * 180) / Math.PI), I = res.current[k];
      const g = svg('g', { transform: `translate(${mx} ${my}) rotate(${deg})`, class: `el-part el-${p.kind}` });
      g.append(...SYMBOL[p.kind](p, res.lit[k], res.ledBurnt[k]));
      const live = Math.abs(I) > 1e-3 && p.kind !== 'voltmeter';
      if (live && still) g.append(svg('path', { d: I > 0 ? 'M-33 -5L-27 0L-33 5' : 'M33 -5L27 0L33 5', fill: 'none', stroke: 'var(--primary)', 'stroke-width': 3 }));
      if (live && !still) {
        const [sx, sy, ex, ey] = I > 0 ? [X(ax), Y(ay), X(bx), Y(by)] : [X(bx), Y(by), X(ax), Y(ay)];
        flows.push(svg('path', { d: `M${sx} ${sy}L${ex} ${ey}`, class: 'el-flow', stroke: 'var(--primary)', 'stroke-width': 5, 'stroke-linecap': 'round', fill: 'none' }));
      }
      syms.push(g);
      // Readings sit beside the part: under (or over, on the bottom row) a level part, starting left of its middle so
      // they clear the + marks of upright parts at the nodes; right of an upright part (left on the last column).
      const across = ay === by, ox = across ? -14 : ax === COLS - 1 ? -26 : 26, oy = across ? (ay === ROWS - 1 ? -22 : 34) : 5;
      const anchor = across ? 'start' : ax === COLS - 1 ? 'end' : 'start';
      if (p.kind === 'ammeter' || p.kind === 'voltmeter') {
        labels.push(label(mx, my + 6, p.kind === 'ammeter' ? 'A' : 'V', 'middle', 17));
        labels.push(label(mx + ox, my + oy, p.kind === 'ammeter' ? `${fmt(Math.abs(I), 3)} A` : `${fmt(Math.abs(res.voltage[k]))} V`, anchor));
      }
      if (p.kind === 'resistor') labels.push(label(mx + ox, my + oy, `${p.r} Ω`, anchor));
    });
    layer.replaceChildren(...flows, ...syms, ...nodes, ...labels);
    EDGES.forEach((edge, i) => {
      const [[x1, y1], [x2, y2]] = edge.map(xy), p = parts[at(parts, edge)];
      hit[i].setAttribute('aria-label', y1 === y2 ? T('edgeH', { row: y1 + 1, c1: x1 + 1, c2: x2 + 1, part: name(p) }) : T('edgeV', { col: x1 + 1, r1: y1 + 1, r2: y2 + 1, part: name(p) }));
    });
  };
  return { draw, pick };
}
