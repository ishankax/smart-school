// The four slides drawn in SVG at true scale: k = pixels per micrometre (0.42 at 400x in a 190 px field).
// Each slide is one pattern tile (seeded, so it looks the same every time) under 300 shapes; field() centres a
// chosen cell in the 200 x 200 view and returns where its parts are, for the label experiment.
import { seeded } from './logic.js';

const n = (v) => Math.round(v * 100) / 100;
const between = (r, a, b) => a + r() * (b - a);
// Copies of a point shifted by the tile size when a shape of radius r crosses a tile edge.
const copies = (x, y, r, W, H) => {
  const xs = [x, ...(x < r ? [x + W] : x > W - r ? [x - W] : [])];
  const ys = [y, ...(!H ? [] : y < r ? [y + H] : y > H - r ? [y - H] : [])];
  return xs.flatMap((a) => ys.map((b) => [a, b]));
};
// Points at least `gap` apart on a wrapping tile (toroidal distance), after the fixed ones.
function scatter(rand, count, W, H, gap, fixed = [], tries = 40) {
  const pts = [...fixed];
  const far = (x, y) => pts.every(([a, b, g = gap]) => {
    const dx = Math.min(Math.abs(x - a), W - Math.abs(x - a)), dy = Math.min(Math.abs(y - b), H - Math.abs(y - b));
    return dx * dx + dy * dy >= g * g;
  });
  const out = [];
  for (let i = 0; i < count; i++) {
    for (let j = 0; j < tries; j++) {
      const x = rand() * W, y = rand() * H;
      if (far(x, y)) { pts.push([x, y]); out.push([x, y]); break; }
    }
  }
  return out;
}
// Onion epidermis (iodine): long brick-like cells in rows, a brown nucleus in each, a big pale vacuole.
function onion(k) {
  const rand = seeded(11), L = 250, W = 70, w = 2 * L, h = 4 * W, s = (v) => n(v * k);
  let walls = '', inside = '';
  const an = {};
  for (let r = 0; r < 4; r++) {
    const y0 = r * W, y1 = y0 + W, shift = (r % 2) * (L / 2) + between(rand, -20, 20);
    walls += `M0 ${s(y0)}Q${s(w / 2)} ${s(y0 + between(rand, -5, 5))} ${s(w)} ${s(y0)}`;
    for (let c = 0; c < 2; c++) {
      const x0 = shift + c * L, tilt = between(rand, -12, 12);
      const left = rand() < 0.5, nx = x0 + L * (left ? between(rand, 0.22, 0.38) : between(rand, 0.62, 0.78)), ny = y0 + W * between(rand, 0.4, 0.6);
      for (const dx of [0, -w]) {
        const x = x0 + dx;
        if (x > w || x + L < 0) continue;
        walls += `M${s(x - tilt / 2)} ${s(y0)}L${s(x + tilt / 2)} ${s(y1)}`;
        inside += `<rect x="${s(x + 22)}" y="${s(y0 + 10)}" width="${s(L - 44)}" height="${s(W - 20)}" rx="${s(14)}" fill="#f3dca0"/>`
          + `<ellipse cx="${s(nx + dx)}" cy="${s(ny)}" rx="${s(12)}" ry="${s(9)}" fill="#7a4512" opacity=".85"/>`
          + `<circle cx="${s(nx + dx + 3)}" cy="${s(ny - 2)}" r="${s(3)}" fill="#3f2206"/>`;
      }
      if (r === 1 && c === 0) {
        Object.assign(an, { centre: [x0 + L / 2, y0 + W / 2], cellwall: [x0 + L * 0.5, y0 + 1], nucleus: [nx, ny], cytoplasm: [left ? x0 + L - 11 : x0 + 11, y0 + W / 2],
          vacuole: [x0 + L * (left ? 0.7 : 0.3), y0 + W / 2] });
      }
    }
  }
  const body = `<rect width="${s(w)}" height="${s(h)}" fill="#dfb260"/>${inside}<path d="${walls}" fill="none" stroke="#6b3d0c" stroke-width="${n(Math.max(0.4, 4 * k))}"/>`;
  return { w: s(w), h: s(h), body, an: scale(an, k) };
}
// Cheek cells (methylene blue): flat, irregular, rounded cells with a small dark nucleus, a few bacteria.
function cheek(k) {
  const rand = seeded(23), W = 360, H = 360, s = (v) => n(v * k);
  const spots = [[180, 180], ...scatter(rand, 7, W, H, 66, [[180, 180]])];
  let body = `<rect width="${s(W)}" height="${s(H)}" fill="#eef4fb"/>`;
  const an = {};
  spots.forEach(([cx, cy], i) => {
    const rr = between(rand, 25, 31), pts = [], nx = between(rand, -6, 6), ny = between(rand, -6, 6), fold = rand() < 0.5;
    for (let j = 0; j < 9; j++) { const a = (j / 9) * Math.PI * 2 + between(rand, -0.15, 0.15); pts.push([Math.cos(a) * rr * between(rand, 0.85, 1.1), Math.sin(a) * rr * between(rand, 0.85, 1.1)]); }
    for (const [x, y] of copies(cx, cy, rr * 1.1, W, H)) {
      body += `<polygon points="${pts.map(([a, b]) => `${s(x + a)},${s(y + b)}`).join(' ')}" fill="#bcd5ef" stroke="#2f5f9a" stroke-width="${n(Math.max(0.35, 1.2 * k))}" stroke-linejoin="round"/>`
        + (fold ? `<path d="M${s(x - rr * 0.6)} ${s(y + rr * 0.3)}q${s(rr * 0.5)} ${s(-rr * 0.4)} ${s(rr * 1.1)} ${s(rr * 0.1)}" fill="none" stroke="#8db4dd" stroke-width="${n(Math.max(0.3, k))}"/>` : '')
        + `<ellipse cx="${s(x + nx)}" cy="${s(y + ny)}" rx="${s(5.5)}" ry="${s(4.5)}" fill="#1e3a8a"/>`;
    }
    if (i === 0) Object.assign(an, { centre: [cx, cy], membrane: [cx + pts[1][0], cy + pts[1][1]], nucleus: [cx + nx, cy + ny], cytoplasm: [cx + nx * 0.3 + pts[6][0] * 0.55, cy + ny * 0.3 + pts[6][1] * 0.55] });
  });
  for (let j = 0; j < 14; j++) body += `<circle cx="${s(rand() * W)}" cy="${s(rand() * H)}" r="${s(0.9)}" fill="#1e3a8a" opacity=".7"/>`;
  return { w: s(W), h: s(H), body, an: scale(an, k) };
}
// Blood smear (Leishman): many pale-centred (biconcave) red cells without nuclei, one lobed white cell, platelets.
function blood(k, pid) {
  const rand = seeded(37), W = 200, H = 200, s = (v) => n(v * k), wc = [100, 100], plasma = [113, 116], plate = [86, 112];
  const reds = scatter(rand, 230, W, H, 7.7, [[...wc, 10.5], [...plasma, 8.5], [...plate, 5.5]]);
  const plates = [plate, ...scatter(rand, 6, W, H, 6, reds.map((p) => [...p, 5.5]))];
  let body = `<rect width="${s(W)}" height="${s(H)}" fill="#f6eaec"/>`;
  for (const [x0, y0] of reds) for (const [x, y] of copies(x0, y0, 3.8, W, H)) body += `<circle cx="${s(x)}" cy="${s(y)}" r="${s(3.75)}" fill="url(#${pid}-rbc)"/>`;
  for (const [x, y] of plates) body += `<circle cx="${s(x)}" cy="${s(y)}" r="${s(1.1)}" fill="#7e4a9e"/>`;
  const [cx, cy] = wc, lobes = [[-2.6, -1.5], [0.4, 1.8], [2.8, -1.2]];
  body += `<circle cx="${s(cx)}" cy="${s(cy)}" r="${s(6.2)}" fill="#e8dcef" stroke="#b9a2cc" stroke-width="${n(Math.max(0.3, 0.6 * k))}"/>`
    + `<path d="${lobes.map(([a, b], i) => `${i ? 'L' : 'M'}${s(cx + a)} ${s(cy + b)}`).join('')}" fill="none" stroke="#4c1d6e" stroke-width="${s(1.1)}"/>`
    + lobes.map(([a, b]) => `<circle cx="${s(cx + a)}" cy="${s(cy + b)}" r="${s(1.9)}" fill="#5b2380"/>`).join('');
  const near = (p) => reds.reduce((b, q) => (Math.hypot(q[0] - p[0], q[1] - p[1]) < Math.hypot(b[0] - p[0], b[1] - p[1]) ? q : b));
  const defs = `<radialGradient id="${pid}-rbc"><stop offset="0" stop-color="#f9dfe2"/><stop offset=".45" stop-color="#f2c0c6"/><stop offset=".8" stop-color="#df8e9a"/><stop offset="1" stop-color="#c86a79"/></radialGradient>`;
  return { w: s(W), h: s(H), body, defs, an: scale({ centre: wc, redcell: near([84, 90]), whitecell: [cx + 2.8, cy - 1.2], platelet: plate, plasma }, k) };
}
// Leaf cross-section: cuticle, upper epidermis, palisade columns, spongy cells with air spaces, a vein with xylem
// (red, lignified) above phloem, lower epidermis with a stoma between two guard cells.
function leaf(k) {
  const rand = seeded(53), W = 250, H = 300, s = (v) => n(v * k), sw = n(Math.max(0.3, 1.2 * k));
  const cell = (x, y, w, h, rx, fill, stroke = '#4f6f3a') => `<rect x="${s(x)}" y="${s(y)}" width="${s(w)}" height="${s(h)}" rx="${s(rx)}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
  const dot = (x, y, r, fill) => `<circle cx="${s(x)}" cy="${s(y)}" r="${s(r)}" fill="${fill}"/>`;
  let body = `<rect width="${s(W)}" height="${s(H)}" fill="#f2f6ea"/><rect width="${s(W)}" height="${s(4)}" fill="#d9cf7a"/><rect y="${s(296)}" width="${s(W)}" height="${s(4)}" fill="#d9cf7a"/>`;
  for (let i = 0; i < 10; i++) body += cell(i * 25 + 0.5, 4.5, 24, 19, 3, '#eef6e4');
  const pw = W / 14;
  for (let i = 0; i < 14; i++) {
    const x = i * pw + 0.8, top = 25 + between(rand, 0, 2), hgt = 76 + between(rand, -4, 3);
    body += cell(x, top, pw - 1.6, hgt, 7, '#d4ebbd');
    for (let j = 0; j < 5; j++) body += dot(x + (j % 2 ? pw - 5.5 : 4), top + 9 + j * 14.5, 2.6, '#2e8b3a');
  }
  const vein = [125, 152], chamber = [65, 262];
  const spongy = scatter(rand, 13, W, 132, 25, [[vein[0], vein[1] - 120, 44], [chamber[0], chamber[1] - 120, 26]]);
  for (const [x0, y0] of spongy) {
    const rx = between(rand, 10, 14), ry = between(rand, 8, 12);
    for (const [x, y] of copies(x0, y0, rx, W, 0)) {
      body += `<ellipse cx="${s(x)}" cy="${s(y + 120)}" rx="${s(rx)}" ry="${s(ry)}" fill="#dcefc8" stroke="#4f6f3a" stroke-width="${sw}"/>` + dot(x - 4, y + 118, 2.2, '#3a9a46') + dot(x + 4, y + 123, 2.2, '#3a9a46');
    }
  }
  const [vx, vy] = vein;
  body += `<ellipse cx="${s(vx)}" cy="${s(vy)}" rx="${s(36)}" ry="${s(31)}" fill="#eef4e2" stroke="#4f6f3a" stroke-width="${n(Math.max(0.4, 2 * k))}"/>`;
  for (const dx of [-15, -5, 5, 15]) body += `<circle cx="${s(vx + dx)}" cy="${s(vy - 10 - Math.abs(dx) / 3)}" r="${s(dx % 10 ? 4.4 : 5.4)}" fill="#fbe4e4" stroke="#b42318" stroke-width="${n(Math.max(0.5, 2.2 * k))}"/>`;
  for (const [dx, dy] of [[-14, 10], [-6, 13], [2, 14], [10, 12], [-10, 18], [6, 19]]) body += `<circle cx="${s(vx + dx)}" cy="${s(vy + dy)}" r="${s(3.3)}" fill="#d3e1f5" stroke="#3b5f8a" stroke-width="${sw}"/>`;
  for (let i = 0; i < 10; i++) {
    const x = i * 25 + 0.5;
    if (x > 40 && x < 85) continue;
    body += cell(x, 276, 24, 19, 3, '#eef6e4');
  }
  body += cell(41, 276, 11, 19, 3, '#eef6e4') + cell(78, 276, 11, 19, 3, '#eef6e4')
    + `<ellipse cx="${s(65)}" cy="${s(286)}" rx="${s(1.8)}" ry="${s(7)}" fill="#3f4f2a"/>`
    + `<ellipse cx="${s(58.5)}" cy="${s(286)}" rx="${s(5.5)}" ry="${s(8)}" fill="#9fd08f" stroke="#2f5a25" stroke-width="${sw}"/><ellipse cx="${s(71.5)}" cy="${s(286)}" rx="${s(5.5)}" ry="${s(8)}" fill="#9fd08f" stroke="#2f5a25" stroke-width="${sw}"/>`;
  const sp = spongy.reduce((b, q) => (Math.hypot(q[0] - 205, q[1] - 80) < Math.hypot(b[0] - 205, b[1] - 80) ? q : b));
  const an = { centre: [vx - 10, 150], cuticle: [150, 2], upperepidermis: [37, 14], palisade: [170, 64], spongy: [sp[0], sp[1] + 120], stoma: [65, 284],
    guardcell: [55, 290], xylem: [vx + 15, vy - 15], phloem: [vx - 10, vy + 18] };
  return { w: s(W), h: s(H), body, an: scale(an, k), band: true };
}
const scale = (an, k) => Object.fromEntries(Object.entries(an).map(([p, [x, y]]) => [p, [x * k, y * k]]));
const DRAW = { onion, cheek, leaf, blood };
/** The slide in a 200 x 200 view with its chosen cell in the middle: { defs, body, parts: {part: [x, y]} }. */
export function field(id, k, pid) {
  const tile = DRAW[id](k, pid), [cx, cy] = tile.an.centre, ox = n(100 - cx), oy = n(100 - cy);
  const defs = `${tile.defs || ''}<pattern id="${pid}" patternUnits="userSpaceOnUse" x="${ox}" y="${oy}" width="${tile.w}" height="${tile.h}">${tile.body}</pattern>`;
  const body = tile.band ? `<rect width="200" height="200" fill="#fafaf4"/><rect y="${oy}" width="200" height="${tile.h}" fill="url(#${pid})"/>`
    : `<rect width="200" height="200" fill="url(#${pid})"/>`;
  const parts = Object.fromEntries(Object.entries(tile.an).filter(([p]) => p !== 'centre').map(([p, [x, y]]) => [p, [n(x + ox), n(y + oy)]]));
  return { defs, body, parts };
}
