// Electronics workbench: a small circuit solver (no DOM) for public/labs/electronics.js and its node tests.
// A part is { kind, a, b, ... } on grid nodes a and b ('x,y' strings). For cells, batteries, LEDs and meters
// the a end is the + end; current is signed from a to b through the part.
export const KINDS = ['cell', 'battery', 'switch', 'bulb', 'resistor', 'led', 'ammeter', 'voltmeter', 'wire'];
export const TOOLS = [...KINDS, 'eraser'];
export const RESISTORS = [2, 5, 10, 100];
export const SOURCES = { cell: [1.5, 0.1], battery: [4.5, 0.3] }; // emf (V), internal resistance (ohm)
const GMIN = 1e-9, WIRE = 0.01, BULB = 6, FULL = 0.36, LED_VF = 2.0, LED_R = 10, LED_MAX = 0.03, LED_FULL = 0.02;
// Gaussian elimination with partial pivoting; A is n x n, b has n entries (both are changed).
export function gauss(A, b) {
  const n = b.length;
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]]; [b[c], b[p]] = [b[p], b[c]];
    for (let r = c + 1; r < n; r++) {
      const f = A[r][c] / A[c][c];
      if (!f) continue;
      for (let k = c; k < n; k++) A[r][k] -= f * A[c][k];
      b[r] -= f * b[c];
    }
  }
  const x = new Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let s = b[r];
    for (let k = r + 1; k < n; k++) s -= A[r][k] * x[k];
    x[r] = s / A[r][r];
  }
  return x;
}
// Each conducting part as conductance g plus an emf e in series (current a->b = g * (Va - Vb - e)), or null.
function model(p, ledOn) {
  switch (p.kind) {
    case 'cell': case 'battery': { const [e, r] = SOURCES[p.kind]; return { g: 1 / r, e }; }
    case 'wire': return { g: 1 / WIRE, e: 0 };
    case 'switch': return p.on ? { g: 1 / WIRE, e: 0 } : null;
    case 'bulb': return { g: 1 / BULB, e: 0 };
    case 'resistor': return { g: 1 / (p.r || 10), e: 0 };
    case 'ammeter': return { g: 1 / WIRE, e: 0 };
    case 'voltmeter': return { g: 1e-7, e: 0 };
    case 'led': return ledOn ? { g: 1 / LED_R, e: LED_VF } : null;
    default: return null;
  }
}
// Nodal analysis: sources and LEDs are Norton equivalents, gmin ties every node to the reference.
function nodal(parts, on) {
  const nodes = [...new Set(parts.flatMap((p) => [p.a, p.b]))], ix = new Map(nodes.map((n, i) => [n, i]));
  const n = nodes.length, G = nodes.map(() => new Array(n).fill(0)), I = new Array(n).fill(0);
  nodes.forEach((_, i) => (G[i][i] += GMIN));
  const ms = parts.map((p, k) => model(p, on[k]));
  parts.forEach((p, k) => {
    const m = ms[k], a = ix.get(p.a), b = ix.get(p.b);
    if (!m || a === b) return;
    G[a][a] += m.g; G[b][b] += m.g; G[a][b] -= m.g; G[b][a] -= m.g;
    I[a] += m.g * m.e; I[b] -= m.g * m.e;
  });
  const v = n ? gauss(G, I) : [];
  const nodeV = Object.fromEntries(nodes.map((id, i) => [id, v[i]]));
  const voltage = parts.map((p) => nodeV[p.a] - nodeV[p.b]);
  const current = parts.map((p, k) => (ms[k] ? ms[k].g * (voltage[k] - ms[k].e) : 0));
  return { nodeV, voltage, current };
}
export function solve(parts) {
  let on = parts.map((p) => p.kind === 'led'), s = nodal(parts, on), stable = false;
  for (let pass = 0; pass < 10 && !stable; pass++) {
    stable = true;
    const next = parts.map((p, k) => {
      if (p.kind !== 'led') return false;
      if (on[k] && s.current[k] < 0) { stable = false; return false; }
      if (!on[k] && s.voltage[k] > LED_VF) { stable = false; return true; }
      return on[k];
    });
    if (!stable) { on = next; s = nodal(parts, on); }
  }
  const { current, voltage, nodeV } = s;
  const shorted = parts.some((p, k) => SOURCES[p.kind] && Math.abs(current[k]) > 5);
  const ledBurnt = parts.map((p, k) => p.kind === 'led' && current[k] > LED_MAX);
  const lit = parts.map((p, k) => {
    if (p.kind === 'bulb') return Math.min(1, (current[k] ** 2 * BULB) / FULL);
    if (p.kind === 'led') return ledBurnt[k] ? 0 : Math.max(0, Math.min(1, current[k] / LED_FULL));
    return 0;
  });
  return { ok: stable, current, voltage, nodeV, shorted, ledBurnt, lit };
}
export const seriesR = (...rs) => rs.reduce((s, r) => s + r, 0);
export const parallelR = (...rs) => 1 / rs.reduce((s, r) => s + 1 / r, 0);
// Ohm's law: give two of V, I, R and get all three back.
export function ohm({ V, I, R }) {
  if (V === undefined) return { V: I * R, I, R };
  if (I === undefined) return { V, I: V / R, R };
  return { V, I, R: V / I };
}
// Best straight line through the origin for V against I: its slope is R.
export const slopeR = (rows) => {
  const vi = rows.reduce((s, r) => s + r.V * r.I, 0), ii = rows.reduce((s, r) => s + r.I * r.I, 0);
  return ii > 0 ? vi / ii : NaN;
};
const has = (parts, kind) => parts.some((p) => p.kind === kind);
// Meter readings, numbered in board order: [{ kind, n, value }]; ammeter in A, voltmeter in V.
export const meters = (parts, res) => {
  const count = { ammeter: 0, voltmeter: 0 };
  return parts.flatMap((p, k) => (p.kind in count
    ? [{ kind: p.kind, n: ++count[p.kind], value: Math.abs(p.kind === 'ammeter' ? res.current[k] : res.voltage[k]) }] : []));
};
// Sources: total current and the resistance the source sees (terminal voltage / current), when there is one source
// and no LED (an LED's 2 V drop would make V / I look like a much larger resistance).
export const sourceInfo = (parts, res) => {
  const ks = parts.map((p, k) => (SOURCES[p.kind] ? k : -1)).filter((k) => k >= 0);
  if (!ks.length) return null;
  const I = Math.max(...ks.map((k) => Math.abs(res.current[k])));
  const R = ks.length === 1 && !has(parts, 'led') ? (I > 1e-6 ? Math.abs(res.voltage[ks[0]]) / I : Infinity) : null;
  return { I, R };
};
const L = (x, y) => `${x},${y}`;
const P = (kind, a, b, more = {}) => ({ kind, a: L(...a), b: L(...b), ...more });
// The usual loop: + end of the source at (0,1), round (0,0) -> (2,0) -> (2,2) -> (0,2).
const SIDE = [P('wire', [0, 0], [0, 1]), P('wire', [1, 2], [2, 2]), P('wire', [0, 2], [1, 2])];
export const EXPERIMENTS = [
  { id: 'light', parts: [P('cell', [0, 1], [0, 2]), P('wire', [0, 0], [0, 1]), P('wire', [0, 0], [1, 0]), P('switch', [1, 0], [2, 0], { on: false }),
    P('wire', [2, 0], [2, 1]), P('bulb', [2, 1], [2, 2])] },
  { id: 'switch', parts: [P('cell', [0, 1], [0, 2]), ...SIDE, P('wire', [0, 0], [1, 0]), P('switch', [1, 0], [2, 0], { on: false }),
    P('wire', [2, 0], [2, 1]), P('bulb', [2, 1], [2, 2])] },
  { id: 'series', parts: [P('cell', [0, 1], [0, 2]), ...SIDE, P('wire', [0, 0], [1, 0]), P('wire', [1, 0], [2, 0]),
    P('bulb', [2, 0], [2, 1]), P('bulb', [2, 1], [2, 2])] },
  { id: 'ohm', parts: [P('battery', [0, 1], [0, 2]), ...SIDE, P('ammeter', [0, 0], [1, 0]), P('wire', [1, 0], [2, 0]),
    P('wire', [2, 0], [2, 1]), P('resistor', [2, 1], [2, 2], { r: 10 }), P('wire', [2, 1], [3, 1]), P('voltmeter', [3, 1], [3, 2]), P('wire', [2, 2], [3, 2])] },
  { id: 'led', parts: [P('battery', [0, 1], [0, 2]), ...SIDE, P('wire', [0, 0], [1, 0]), P('wire', [1, 0], [2, 0]),
    P('wire', [2, 0], [2, 1]), P('led', [2, 2], [2, 1])] },
  { id: 'short', parts: [P('cell', [0, 1], [0, 2]), ...SIDE, P('wire', [0, 0], [1, 0]), P('wire', [1, 0], [2, 0]),
    P('wire', [2, 0], [2, 1]), P('wire', [2, 1], [2, 2])] },
  { id: 'free', parts: [] },
];
// st carries what the lab saw earlier: litOnce (bulb lit through a closed switch) and rows ({ V, I, r }) from Record.
const bulbsLit = (parts, res, min) => parts.some((p, k) => p.kind === 'bulb' && res.lit[k] > min);
export const litBySwitch = (parts, res) =>
  parts.some((p, k) => p.kind === 'switch' && p.on && Math.abs(res.current[k]) > 0.01) && bulbsLit(parts, res, 0.2);
export function goalMet(id, res, parts, st = {}) {
  switch (id) {
    case 'light': return litBySwitch(parts, res);
    case 'switch': return Boolean(st.litOnce) && has(parts, 'bulb') && parts.some((p) => p.kind === 'switch' && !p.on) && !bulbsLit(parts, res, 0.05);
    case 'series': {
      const src = parts.filter((p) => SOURCES[p.kind]), bulbs = parts.map((p, k) => (p.kind === 'bulb' ? res.lit[k] : null)).filter((x) => x !== null);
      return !res.shorted && src.length === 1 && src[0].kind === 'cell' && bulbs.length >= 2 && bulbs.every((x) => x >= 0.9);
    }
    case 'ohm': {
      const rows = st.rows || [], r = rows[0]?.r;
      if (rows.length < 3 || !r || rows.some((x) => x.r !== r || !(x.I > 0))) return false;
      if (new Set(rows.map((x) => x.V.toFixed(2))).size < 2) return false;
      return Math.abs(slopeR(rows) - r) / r <= 0.05;
    }
    case 'led': return !res.ledBurnt.some(Boolean) && parts.some((p, k) => p.kind === 'led' && res.lit[k] > 0.3);
    case 'short': return !res.shorted && has(parts, 'bulb') && bulbsLit(parts, res, 0.5);
    default: return false;
  }
}
// Every lab.electronics.* string key the lab uses (the test checks each exists in en, si and ta).
const E = 'lab.electronics.';
export const KEYS = [
  ...['name', 'short', 'how', 'goal', 'parts', 'experiments', 'board', 'value', 'empty', 'open', 'closed', 'edgeH', 'edgeV',
    'total', 'rTotal', 'record', 'needMeters', 'ohm.reset', 'ohm.slope', 'ohm.v', 'ohm.i', 'ohm.r', 'ohm.graph',
    'warn.short', 'warn.burnt', 'safe.short', 'safe.burnt', 'safe.mains'].map((k) => E + k),
  ...TOOLS.map((k) => `${E}part.${k}`),
  ...EXPERIMENTS.flatMap(({ id }) => ['name', 'how', 'goal'].map((k) => `${E}exp.${id}.${k}`)),
];
