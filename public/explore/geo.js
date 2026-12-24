// Map maths for #/maps. Coordinates are [lon, lat] in degrees; polygons are GeoJSON-style lists of rings.
// Paths are SVG strings centred on (0,0) for the globe and inside a w x h box for the flat map.
const RAD = Math.PI / 180;
const f = (v) => Math.round(v * 10) / 10;

/** Orthographic projection onto a unit globe centred at `centre` = [lon, lat]; y grows downwards. */
export function ortho(lon, lat, [lon0, lat0]) {
  const l = lon * RAD, p = lat * RAD, l0 = lon0 * RAD, p0 = lat0 * RAD;
  const cosc = Math.sin(p0) * Math.sin(p) + Math.cos(p0) * Math.cos(p) * Math.cos(l - l0);
  return {
    x: Math.cos(p) * Math.sin(l - l0),
    y: -(Math.cos(p0) * Math.sin(p) - Math.sin(p0) * Math.cos(p) * Math.cos(l - l0)),
    visible: cosc >= 0,
  };
}

// shortcut: hidden points are pushed onto the globe edge instead of clipping the ring properly; shapes that wrap
// far round the back look a little stretched at the edge. Upgrade to great-circle clipping if that shows.
/** SVG path for polygons on a globe of radius r; rings wholly on the far side are left out. */
export function globePath(polys, centre, r) {
  let d = '';
  for (const poly of polys) {
    for (const ring of poly) {
      const pts = ring.map(([lon, lat]) => ortho(lon, lat, centre));
      if (!pts.some((q) => q.visible)) continue;
      const xy = pts.map((q) => {
        if (q.visible) return [q.x * r, q.y * r];
        const len = Math.hypot(q.x, q.y) || 1;
        return [(q.x / len) * r, (q.y / len) * r];
      });
      d += 'M' + xy.map(([x, y]) => `${f(x)},${f(y)}`).join('L') + 'Z';
    }
  }
  return d;
}

/** Scale and offset that fit all `shapes` (each a list of polygons) into w x h, north up, true shape near the middle. */
export function flatFit(shapes, w, h) {
  let minLon = Infinity, maxLon = -Infinity, minLat = Infinity, maxLat = -Infinity;
  for (const polys of shapes) for (const poly of polys) for (const ring of poly) for (const [lon, lat] of ring) {
    minLon = Math.min(minLon, lon); maxLon = Math.max(maxLon, lon);
    minLat = Math.min(minLat, lat); maxLat = Math.max(maxLat, lat);
  }
  const kx = Math.cos(((minLat + maxLat) / 2) * RAD);
  const s = Math.min(w / ((maxLon - minLon) * kx), h / (maxLat - minLat));
  return { minLon, maxLat, kx, s, ox: (w - (maxLon - minLon) * kx * s) / 2, oy: (h - (maxLat - minLat) * s) / 2 };
}

/** SVG path for polygons on the flat map made by flatFit. */
export function flatPath(polys, { minLon, maxLat, kx, s, ox, oy }) {
  return polys.map((poly) => poly.map((ring) => 'M' + ring.map(([lon, lat]) =>
    `${f(ox + (lon - minLon) * kx * s)},${f(oy + (maxLat - lat) * s)}`).join('L') + 'Z').join('')).join('');
}

/** [x, y] of one [lon, lat] on the flat map made by flatFit. */
export const flatPoint = ([lon, lat], { minLon, maxLat, kx, s, ox, oy }) => [f(ox + (lon - minLon) * kx * s), f(oy + (maxLat - lat) * s)];

/** SVG path for open lines (rivers) on the flat map. */
export const flatLine = (lines, fit) => lines.map((l) => 'M' + l.map((p) => flatPoint(p, fit).join(',')).join('L')).join('');

/** SVG path for open lines on the globe; the pen lifts where a line goes round the back. */
export function globeLine(lines, centre, r) {
  let d = '';
  for (const l of lines) {
    let pen = false;
    for (const [lon, lat] of l) {
      const q = ortho(lon, lat, centre);
      if (!q.visible) { pen = false; continue; }
      d += `${pen ? 'L' : 'M'}${f(q.x * r)},${f(q.y * r)}`;
      pen = true;
    }
  }
  return d;
}
