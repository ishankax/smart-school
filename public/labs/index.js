import { phetLabs } from './phet.js';
import { UNIT_LABS } from './unitmap.js';
// Visual labs: small interactive modules, each linked to syllabus units. Unit keys drop the language part of the
// unit id (g3-mathematics-si-2018-u6 -> g3-mathematics-2018-u6) so Sinhala and Tamil syllabi share a lab.
const u = (grade, subject, year, ...nums) => nums.map((n) => `g${grade}-${subject}-${year}-u${n}`);

export const LABS = [
  { id: 'numberline', grades: [1, 2, 3], subject: 'mathematics',
    units: [...u(1, 'mathematics', 2026, 17, 19, 22, 24, 26), ...u(2, 'mathematics', 2016, 6, 7, 14, 15, 32, 33), ...u(3, 'mathematics', 2018, 3, 5)] },
  { id: 'shapes', grades: [1, 2, 3, 4, 5], subject: 'mathematics',
    units: [...u(1, 'mathematics', 2026, 20), ...u(2, 'mathematics', 2016, 1, 2, 8, 20, 34), ...u(3, 'mathematics', 2018, 8),
      ...u(4, 'mathematics', 2019, 8, 35), ...u(5, 'mathematics', '2020-2', 16)] },
  { id: 'balance', grades: [1, 2, 3, 4, 5], subject: 'mathematics',
    units: [...u(1, 'mathematics', 2026, 15), ...u(2, 'mathematics', 2016, 18, 22), ...u(3, 'mathematics', 2018, 30),
      ...u(4, 'mathematics', 2019, 14, 27), ...u(5, 'mathematics', '2020-2', 14, 30)] },
  { id: 'clock', grades: [2, 3, 4, 5], subject: 'mathematics',
    units: [...u(2, 'mathematics', 2016, 17), ...u(3, 'mathematics', 2018, 6), ...u(4, 'mathematics', 2019, 17, 22), ...u(5, 'mathematics', '2020-2', 8, 22)] },
  { id: 'water', grades: [1, 2, 3, 4, 5], subject: 'environment',
    units: [...u(1, 'environment', 2026, 7), ...u(2, 'environment', 2016, 4), ...u(3, 'environment', 2018, 8), ...u(4, 'environment', 2019, 8),
      ...u(5, 'environment', 2020, 8)] },
  { id: 'fractions', grades: [3, 4, 5], subject: 'mathematics',
    units: [...u(3, 'mathematics', 2018, 10), ...u(4, 'mathematics', 2019, 7), ...u(5, 'mathematics', 2020, 17), ...u(5, 'mathematics', '2020-2', 6)] },
  { id: 'plants', grades: [1, 3, 4, 5], subject: 'environment',
    units: [...u(1, 'environment', 2026, 3), ...u(3, 'environment', 2018, 3, 10), ...u(4, 'environment', 2019, 3, 10), ...u(5, 'environment', 2020, 3, 10)] },
  { id: 'circuit', grades: [1, 2, 3, 4, 5], subject: 'environment',
    units: [...u(1, 'environment', 2026, 12), ...u(2, 'environment', 2016, 13), ...u(3, 'environment', 2018, 11), ...u(4, 'environment', 2019, 11), ...u(5, 'environment', 2020, 9)] },
  { id: 'money', grades: [1, 2, 3, 4, 5], subject: 'mathematics',
    units: [...u(1, 'mathematics', 2026, 18), ...u(1, 'mathematics', 2016, 30), ...u(2, 'mathematics', 2016, 24), ...u(3, 'mathematics', 2018, 14, 25),
      ...u(4, 'mathematics', 2019, 19, 34), ...u(5, 'mathematics', 2020, 15, 26), ...u(5, 'mathematics', '2020-2', 11, 20)] },
  // Weight units already tied to the balance lab (listed first) are left out here.
  { id: 'measure', grades: [1, 2, 3, 4, 5], subject: 'mathematics',
    units: [...u(1, 'mathematics', 2026, 14, 25), ...u(1, 'mathematics', 2016, 12, 14, 23), ...u(2, 'mathematics', 2016, 11, 19), ...u(3, 'mathematics', 2018, 4, 27),
      ...u(4, 'mathematics', 2019, 3, 21), ...u(5, 'mathematics', 2020, 6, 10, 24, 28), ...u(5, 'mathematics', '2020-2', 10, 19)] },
  // Grades 6-13, batch 1: Science and Physics (Grade 7 and 9 Science; A/L Physics, SFT, Combined Maths).
  { id: 'forces', grades: [7, 9, 12, 13], subject: 'science',
    units: [...u(7, 'science', 'current', 6), ...u(9, 'science', 'current', 3), ...u(12, 'physics', 'current', 2), ...u(12, 'sft', 'current', 5),
      ...u(12, 'combined-maths', 'current', 19)] },
  { id: 'pendulum', grades: [12], subject: 'physics', units: u(12, 'physics', 'current', 3) },
  { id: 'waves', grades: [9, 12], subject: 'science', units: [...u(9, 'science', 'current', 6), ...u(12, 'physics', 'current', 3)] },
  { id: 'optics', grades: [9, 12], subject: 'science', units: [...u(9, 'science', 'current', 6), ...u(12, 'physics', 'current', 3)] },
  { id: 'ohm', grades: [12, 13], subject: 'physics', units: [...u(12, 'sft', 'current', 9), ...u(13, 'physics', 'current', 4)] },
  { id: 'density', grades: [7, 9, 13], subject: 'science',
    units: [...u(7, 'science', 'current', 5), ...u(9, 'science', 'current', 4), ...u(13, 'sft', 'current', 3)] },
  { id: 'levers', grades: [12], subject: 'sft', units: [...u(12, 'sft', 'current', 8), ...u(12, 'combined-maths', 'current', 18)] },
  { id: 'heat', grades: [12], subject: 'physics', units: [...u(12, 'physics', 'current', 4), ...u(12, 'sft', 'current', 10)] },
  { id: 'opticsbench', grades: [6, 9, 11, 12], subject: 'physics', units: [...u(6, 'science', 'current', 5), ...u(9, 'science', 'current', 6), ...u(11, 'science', 'current', 5), ...u(12, 'physics', 'current', 3)] },
  // Batch 2: Chemistry and Biology.
  { id: 'atom', grades: [7, 9, 12], subject: 'chemistry',
    units: [...u(7, 'science', 'current', 5), ...u(9, 'science', 'current', 4), ...u(12, 'chemistry', 'current', 1, 2)] },
  { id: 'periodic', grades: [12], subject: 'chemistry', units: u(12, 'chemistry', 'current', 1, 6) },
  { id: 'ph', grades: [7, 9, 13], subject: 'chemistry', units: [...u(7, 'science', 'current', 5), ...u(9, 'science', 'current', 4), ...u(13, 'chemistry', 'current', 2)] },
  { id: 'gas', grades: [12], subject: 'chemistry', units: u(12, 'chemistry', 'current', 4) },
  { id: 'rates', grades: [12, 13], subject: 'chemistry', units: [...u(12, 'sft', 'current', 12), ...u(13, 'chemistry', 'current', 1)] },
  { id: 'chemlab', grades: [7, 8, 9, 10, 11, 12, 13], subject: 'chemistry', units: [...u(7, 'science', 'current', 5), ...u(8, 'science', 'current', 6), ...u(9, 'science', 'current', 4), ...u(10, 'science', 'current', 3), ...u(11, 'science', 'current', 9), ...u(12, 'chemistry', 'current', 1, 3, 5, 6), ...u(13, 'chemistry', 'current', 2), ...u(12, 'sft', 'current', 11), ...u(12, 'bst', 'current', 5), ...u(12, 'agriculture', 'current', 3)] },
  { id: 'cell', grades: [12], subject: 'biology', units: [...u(12, 'biology', 'current', 3), ...u(12, 'sft', 'current', 4)] },
  { id: 'division', grades: [12], subject: 'biology', units: u(12, 'biology', 'current', 4) },
  { id: 'genetics', grades: [12, 13], subject: 'biology', units: [...u(13, 'biology', 'current', 5, 6), ...u(12, 'agriculture', 'current', 9)] },
  { id: 'biolab', grades: [6, 7, 8, 9, 10, 11, 12, 13], subject: 'biology', units: [...u(6, 'science', 'current', 1), ...u(6, 'health', 'current', 7), ...u(7, 'science', 'current', 3), ...u(8, 'science', 'current', 1, 3, 7, 9), ...u(9, 'science', 'current', 5), ...u(10, 'science', 'current', 1), ...u(10, 'health', 'current', 6), ...u(11, 'science', 'current', 1, 2), ...u(12, 'biology', 'current', 1, 2, 3, 8, 15), ...u(12, 'sft', 'current', 4, 13), ...u(12, 'home-economics', 'current', 2), ...u(13, 'biology', 'current', 13), ...u(13, 'agriculture', 'current', 2)] },
  // Batch 3: Maths (A/L Mathematics, Combined Maths, SFT; statistics also for Geography).
  { id: 'grapher', grades: [12, 13], subject: 'mathematics',
    units: [...u(12, 'mathematics', 'current', 5, 6, 7, 10), ...u(12, 'combined-maths', 'current', 2, 3, 4), ...u(13, 'combined-maths', 'current', 2), ...u(13, 'sft', 'current', 6)] },
  { id: 'trig', grades: [12], subject: 'mathematics', units: [...u(12, 'combined-maths', 'current', 8, 9, 10, 11), ...u(12, 'sft', 'current', 7)] },
  { id: 'probability', grades: [12, 13], subject: 'mathematics', units: [...u(12, 'mathematics', 'current', 14), ...u(13, 'combined-maths', 'current', 12)] },
  { id: 'stats', grades: [12, 13], subject: 'mathematics',
    units: [...u(12, 'mathematics', 'current', 11, 12, 13), ...u(13, 'combined-maths', 'current', 13), ...u(13, 'sft', 'current', 7), ...u(13, 'geography', 'current', 15)] },
  { id: 'pythagoras', grades: [12], subject: 'sft', units: u(12, 'sft', 'current', 3) },
  { id: 'vectors', grades: [12], subject: 'mathematics', units: u(12, 'combined-maths', 'current', 17, 18) },
  { id: 'calculus', grades: [12, 13], subject: 'mathematics',
    units: [...u(12, 'mathematics', 'current', 9), ...u(13, 'mathematics', 'current', 3, 4), ...u(12, 'combined-maths', 'current', 13, 14, 15), ...u(13, 'combined-maths', 'current', 1)] },
  { id: 'venn', grades: [12], subject: 'mathematics', units: u(12, 'mathematics', 'current', 2, 3) },
  // Batch 4: ICT, motion, economics and geography.
  { id: 'gates', grades: [12], subject: 'ict', units: u(12, 'ict', 'current', 4) },
  { id: 'binary', grades: [12], subject: 'ict', units: u(12, 'ict', 'current', 3) },
  { id: 'algorithm', grades: [11, 13], subject: 'ict', units: [...u(11, 'ict', 'current', 1), ...u(13, 'ict', 'current', 2)] },
  { id: 'projectile', grades: [12], subject: 'combined-maths', units: [...u(12, 'combined-maths', 'current', 19), ...u(12, 'physics', 'current', 2)] },
  { id: 'orbits', grades: [13], subject: 'physics', units: u(13, 'physics', 'current', 1) },
  { id: 'magnet', grades: [13], subject: 'physics', units: u(13, 'physics', 'current', 3) },
  { id: 'electronics', grades: [4, 5, 8, 9, 11, 12, 13], subject: 'physics', units: [...u(4, 'environment', 2019, 11), ...u(5, 'environment', 2020, 9), ...u(8, 'science', 'current', 8), ...u(8, 'ict', 'current', 5), ...u(9, 'ict', 'current', 4), ...u(11, 'science', 'current', 7, 8), ...u(12, 'sft', 'current', 9), ...u(13, 'physics', 'current', 4, 5)] },
  { id: 'market', grades: [12], subject: 'economics', units: u(12, 'economics', 'current', 2, 3) },
  { id: 'contours', grades: [12], subject: 'geography', units: u(12, 'geography', 'current', 14, 15, 16) },
  // Primary labs (12 Dec 2026)
  { id: 'placevalue', grades: [2, 3, 4, 5], subject: 'mathematics', units: [...u(2, 'mathematics', 2016, 13, 23, 26, 27), ...u(3, 'mathematics', 2018, 2, 13, 23, 26), ...u(4, 'mathematics', 2019, 1, 9, 25), ...u(5, 'mathematics', 2020, 1, 2)] },
  { id: 'tenframe', grades: [1, 2], subject: 'mathematics', units: [...u(1, 'mathematics', 2016, 16, 24, 26, 27, 32, 33), ...u(1, 'mathematics', 2026, 7, 17, 19, 22, 24, 26), ...u(2, 'mathematics', 2016, 6, 7, 14, 15)] },
  { id: 'arrays', grades: [3, 4, 5], subject: 'mathematics', units: [...u(3, 'mathematics', 2018, 7, 9, 20, 22, 32, 33), ...u(4, 'mathematics', 2019, 6, 11, 20, 23, 30, 31), ...u(5, 'mathematics', 2020, 5, 7, 12, 13, 22)] },
  { id: 'patterns', grades: [1, 2, 3, 4, 5], subject: 'mathematics', units: [...u(1, 'mathematics', 2016, 18, 20), ...u(1, 'mathematics', 2026, 6, 21), ...u(2, 'mathematics', 2016, 5, 30), ...u(3, 'mathematics', 2018, 15, 21), ...u(4, 'mathematics', 2019, 5), ...u(5, 'mathematics', 2020, 11, 25)] },
  { id: 'symmetry', grades: [3, 4, 5], subject: 'mathematics', units: [...u(3, 'mathematics', 2018, 21), ...u(4, 'mathematics', 2019, 35), ...u(5, 'mathematics', 2020, 31)] },
  { id: 'area', grades: [4, 5], subject: 'mathematics', units: [...u(4, 'mathematics', 2019, 35), ...u(5, 'mathematics', 2020, 16, 30)] },
  { id: 'angles', grades: [3, 4, 5], subject: 'mathematics', units: [...u(3, 'mathematics', 2018, 11), ...u(4, 'mathematics', 2019, 15), ...u(5, 'mathematics', 2020, 8, 21)] },
  { id: 'solids', grades: [1, 2, 3, 4, 5], subject: 'mathematics', units: [...u(1, 'mathematics', 2016, 13), ...u(1, 'mathematics', 2026, 20), ...u(2, 'mathematics', 2016, 8, 20, 34), ...u(3, 'mathematics', 2018, 8), ...u(4, 'mathematics', 2019, 8), ...u(5, 'mathematics', 2020, 8, 20)] },
  { id: 'pictogram', grades: [3, 4, 5], subject: 'mathematics', units: [...u(3, 'mathematics', 2018, 19, 31), ...u(4, 'mathematics', 2019, 10, 33), ...u(5, 'mathematics', 2020, 14, 29)] },
  { id: 'shadows', grades: [1, 2, 3, 4, 5], subject: 'environment', units: [...u(1, 'environment', 2026, 8), ...u(2, 'environment', 2016, 6, 13), ...u(3, 'environment', 2018, 13), ...u(4, 'environment', 2019, 13), ...u(5, 'environment', 2020, 13), ...u(1, 'mathematics', 2016, 31)] },
  { id: 'weather', grades: [1, 2, 3, 4, 5], subject: 'environment', units: [...u(1, 'environment', 2026, 7), ...u(2, 'environment', 2016, 4, 9), ...u(3, 'environment', 2018, 8, 14), ...u(4, 'environment', 2019, 8, 14), ...u(5, 'environment', 2020, 8, 14)] },
  { id: 'floatsink', grades: [2, 3, 4, 5], subject: 'environment', units: [...u(2, 'environment', 2016, 4), ...u(3, 'environment', 2018, 5, 8), ...u(4, 'environment', 2019, 5, 8), ...u(5, 'environment', 2020, 5, 8)] },
  { id: 'foodplate', grades: [1, 2, 3, 4, 5], subject: 'environment', units: [...u(1, 'environment', 2026, 5), ...u(2, 'environment', 2016, 7), ...u(3, 'environment', 2018, 1, 6), ...u(4, 'environment', 2019, 1, 6), ...u(5, 'environment', 2020, 1, 6)] },
  { id: 'lifecycle', grades: [1, 2, 3, 4, 5], subject: 'environment', units: [...u(1, 'environment', 2026, 3, 6), ...u(2, 'environment', 2016, 3, 9), ...u(3, 'environment', 2018, 3, 4, 10), ...u(4, 'environment', 2019, 3, 4, 10), ...u(5, 'environment', 2020, 3, 4, 10)] },
  { id: 'senses', grades: [1, 2, 3, 4, 5], subject: 'environment', units: [...u(1, 'environment', 2026, 5, 11), ...u(2, 'environment', 2016, 8, 10), ...u(3, 'environment', 2018, 1), ...u(4, 'environment', 2019, 1), ...u(5, 'environment', 2020, 1, 15)] },
  { id: 'body', grades: [1, 2, 3, 4, 5], subject: 'environment', units: [...u(1, 'environment', 2026, 5), ...u(2, 'environment', 2016, 10), ...u(3, 'environment', 2018, 1, 7), ...u(4, 'environment', 2019, 1, 7), ...u(5, 'environment', 2020, 1, 7)] },
  // Primary labs for every subject (12 Dec 2026); their units come from UNIT_LABS (unitmap.js).
  { id: 'listen', grades: [1, 2, 3, 4, 5], subject: 'mother-tongue', units: [] },
  { id: 'wordbuild', grades: [1, 2, 3, 4, 5], subject: 'mother-tongue', units: [] },
  { id: 'firstletter', grades: [1, 2, 3, 4, 5], subject: 'mother-tongue', units: [] },
  { id: 'sentence', grades: [1, 2, 3, 4, 5], subject: 'mother-tongue', units: [] },
  { id: 'story', grades: [1, 2, 3, 4, 5], subject: 'mother-tongue', units: [] },
  { id: 'picsort', grades: [1, 2, 3, 4, 5], subject: 'environment', units: [] },
  { id: 'counting', grades: [1, 2, 3, 4, 5], subject: 'mathematics', units: [] },
  { id: 'hundred', grades: [1, 2, 3, 4, 5], subject: 'mathematics', units: [] },
  { id: 'compare', grades: [1, 2, 3, 4, 5], subject: 'mathematics', units: [] },
  { id: 'ordinal', grades: [1, 2, 3, 4, 5], subject: 'mathematics', units: [] },
  { id: 'takeaway', grades: [1, 2, 3, 4, 5], subject: 'mathematics', units: [] },
  { id: 'capacity', grades: [1, 2, 3, 4, 5], subject: 'mathematics', units: [] },
  { id: 'calendar', grades: [1, 2, 3, 4, 5], subject: 'mathematics', units: [] },
  { id: 'lengths', grades: [1, 2, 3, 4, 5], subject: 'mathematics', units: [] },
  { id: 'goodhabits', grades: [1, 2, 3, 4, 5], subject: 'general', units: [] },
  { id: 'festivals', grades: [1, 2, 3, 4, 5], subject: 'general', units: [] },
  { id: 'worship', grades: [1, 2, 3, 4, 5], subject: 'general', units: [] },
  { id: 'feelings', grades: [1, 2, 3, 4, 5], subject: 'environment', units: [] },
  { id: 'roadsafety', grades: [1, 2, 3, 4, 5], subject: 'environment', units: [] },
  { id: 'colours', grades: [1, 2, 3, 4, 5], subject: 'general', units: [] },
  { id: 'rhythm', grades: [1, 2, 3, 4, 5], subject: 'general', units: [] },
  { id: 'helpers', grades: [1, 2, 3, 4, 5], subject: 'environment', units: [] },
];
LABS.push(...phetLabs(u));

export const unitKey = (id) => String(id).replace(/-(si|ta|en)-/, '-');
// Own lab names live under lab.<id>, PhET sims under lab.phet.<sim>.
export const labName = (t, l) => t(l.phet ? `lab.phet.${l.phet}` : `lab.${l.id}.name`);
export const labsForUnit = (id) => { const k = unitKey(id), m = UNIT_LABS[k] || []; return LABS.filter((l) => l.units.includes(k) || m.includes(l.id)); };

// Shared helpers for lab modules.
export const svg = (tag, attrs = {}) => {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
};
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// A labelled slider; its value shows in <b id="<id>-v">.
export const range = (id, label, min, max, step, val) =>
  `<label class="slide">${label}: <b id="${id}-v"></b><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${val}"></label>`;
// Wires sliders to a redraw; returns a getter for their current numbers.
export const bindRanges = (el, ids, draw) => {
  const get = () => Object.fromEntries(ids.map((id) => [id, Number(el.querySelector(`#${id}`).value)]));
  ids.forEach((id) => (el.querySelector(`#${id}`).oninput = draw));
  return get;
};
export const fmt = (n, d = 2) => (Number.isFinite(n) ? String(Math.round(n * 10 ** d) / 10 ** d) : '∞');
// The "try this" line under a lab; turns green with a cheer once met.
export const goal = (el, t, id, met) => {
  const g = el.querySelector('#goal');
  g.textContent = `${t(`lab.${id}.goal`)}${met ? ` ✓ ${t('lab.goalMet')}` : ''}`;
  g.classList.toggle('met', met);
};
export const nums = (el, pairs) => (el.querySelector('#nums').innerHTML = pairs.map(([k, v]) => (v === '' ? `<span>${k}</span>` : `<span>${k}: <b>${v}</b></span>`)).join(''));
// A coordinate grid in a W x H svg: returns { g, X, Y, path(f) } mapping maths coordinates to pixels.
export const axes = (W, H, [x0, x1], [y0, y1], step = 1) => {
  const X = (x) => ((x - x0) / (x1 - x0)) * W, Y = (y) => H - ((y - y0) / (y1 - y0)) * H, g = svg('g');
  for (let x = Math.ceil(x0 / step) * step; x <= x1; x += step) g.append(svg('line', { x1: X(x), y1: 0, x2: X(x), y2: H, stroke: x === 0 ? 'currentColor' : 'var(--line)', 'stroke-width': x === 0 ? 1.5 : 0.5 }));
  for (let y = Math.ceil(y0 / step) * step; y <= y1; y += step) g.append(svg('line', { x1: 0, y1: Y(y), x2: W, y2: Y(y), stroke: y === 0 ? 'currentColor' : 'var(--line)', 'stroke-width': y === 0 ? 1.5 : 0.5 }));
  const path = (f, n = 200) => {
    let d = '', pen = false;
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n, y = f(x);
      if (!Number.isFinite(y) || y < y0 - (y1 - y0) || y > y1 + (y1 - y0)) { pen = false; continue; } // lift the pen off-chart
      d += `${pen ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(y).toFixed(1)}`; pen = true;
    }
    return d;
  };
  return { g, X, Y, path };
};
