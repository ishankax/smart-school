// Pure logic for the labs (no DOM), so node --test can check it.
export const fractionsEqual = (a, b, c, d) => a * d === b * c;

export const DENOMS = [1000, 500, 100, 50, 20, 10, 5, 2, 1];
// Greedy change is optimal for this set of notes and coins. Returns [[denomination, count], ...].
export const makeChange = (amount) => {
  const out = [];
  let left = Math.max(0, Math.floor(amount));
  for (const d of DENOMS) { const n = Math.floor(left / d); if (n) out.push([d, n]); left -= n * d; }
  return out;
};

// The loop battery -> switch -> bulb -> back is closed when every wire is joined, the switch is on and any object in the gap conducts.
export const circuitClosed = (wires, switchOn, item) => wires.every(Boolean) && !!switchOn && (item == null || !!item.conducts);
export const ITEMS = [
  { id: 'coin', conducts: true }, { id: 'key', conducts: true }, { id: 'eraser', conducts: false },
  { id: 'lead', conducts: true }, { id: 'ruler', conducts: false },
];

// One simulated day: a plant with light, water and air grows; each missing need makes it wilt.
export const plantDay = (health, { light, water, air }) => {
  const have = [light, water, air].filter(Boolean).length;
  return Math.max(0, Math.min(100, health + (have === 3 ? 15 : -(3 - have) * 10)));
};

export const OBJECTS = [
  { id: 'pencil', cm: 17, g: 5 }, { id: 'eraser', cm: 5, g: 10 }, { id: 'pen', cm: 14, g: 12 },
  { id: 'key', cm: 6, g: 15 }, { id: 'spoon', cm: 15, g: 30 }, { id: 'book', cm: 24, g: 450 },
];

// Grade 6-13 labs (batch 1: Science and Physics). SI units throughout.
export const G = 9.8;
// Block pushed on a surface: friction holds it until the push beats mu*m*g (one mu for starting and sliding).
export const motion = (F, m, mu) => { const friction = Math.min(F, mu * m * G); return { friction, net: F - friction, a: (F - friction) / m }; };
export const period = (L, g = G) => 2 * Math.PI * Math.sqrt(L / g);
export const wavelength = (v, f) => v / f;
// Thin convex lens, real-is-positive: v > 0 real and inverted, v < 0 virtual and upright, u = f gives no image.
export const lensImage = (u, f) => { if (u === f) return { v: Infinity, m: Infinity }; const v = (u * f) / (u - f); return { v, m: -v / u }; };
export const resistance = (r1, r2, parallel) => (parallel ? (r1 * r2) / (r1 + r2) : r1 + r2);
// Fraction of the object under the surface, or null if it sinks.
export const floats = (obj, liquid) => (obj < liquid ? obj / liquid : null);
// Moments about the pivot: < 0 load side goes down, 0 level, > 0 effort side goes down.
export const turning = (load, d1, effort, d2) => Math.round((effort * d2 - load * d1) * 1000) / 1000;
// 1 kg of ice from -20 C with Q kJ of heat added: temperature and state.
export const WATER = { ci: 2.1, lf: 334, cw: 4.2, lv: 2260, cs: 2.0 };
export const heatWater = (Q) => {
  const { ci, lf, cw, lv, cs } = WATER;
  const steps = [['ice', ci * 20, (q) => -20 + q / ci], ['melting', lf, () => 0], ['water', cw * 100, (q) => q / cw], ['boiling', lv, () => 100]];
  let q = Math.max(0, Q);
  for (const [state, need, temp] of steps) { if (q <= need) return { state, t: temp(q), done: q / need }; q -= need; }
  return { state: 'steam', t: 100 + q / cs, done: 1 };
};

// Batch 2: Chemistry and Biology.
// First 20 elements: symbol, common neutron count, Pauling electronegativity (null for noble gases),
// first ionisation energy (kJ/mol), covalent radius (pm).
export const ELEMENTS = [
  ['H', 0, 2.2, 1312, 31], ['He', 2, null, 2372, 28], ['Li', 4, 0.98, 520, 128], ['Be', 5, 1.57, 900, 96], ['B', 6, 2.04, 801, 84],
  ['C', 6, 2.55, 1086, 76], ['N', 7, 3.04, 1402, 71], ['O', 8, 3.44, 1314, 66], ['F', 10, 3.98, 1681, 57], ['Ne', 10, null, 2081, 58],
  ['Na', 12, 0.93, 496, 166], ['Mg', 12, 1.31, 738, 141], ['Al', 14, 1.61, 578, 121], ['Si', 14, 1.9, 787, 111], ['P', 16, 2.19, 1012, 107],
  ['S', 16, 2.58, 1000, 105], ['Cl', 18, 3.16, 1251, 102], ['Ar', 22, null, 1521, 106], ['K', 20, 0.82, 419, 203], ['Ca', 20, 1.0, 590, 176],
].map(([sym, n, en, ie, r], i) => ({ z: i + 1, sym, n, en, ie, r }));
// Electrons into shells 2, 8, 8, 2 (right for the first 20 elements).
export const shells = (e) => [2, 8, 8, 2].reduce((out, cap) => { const k = Math.min(cap, e - out.reduce((a, b) => a + b, 0)); return k > 0 ? [...out, k] : out; }, []);
// Group (1-8, noble gases 8) and period of element z <= 20.
export const place = (z) => { const s = shells(z); return { period: s.length, group: z === 2 ? 8 : s[s.length - 1] }; };
export const indicator = (name, pH) => ({
  litmus: pH < 5 ? 'red' : pH > 8 ? 'blue' : 'purple',
  phenol: pH < 8.2 ? 'clear' : 'pink',
  universal: pH < 3 ? 'red' : pH < 5 ? 'orange' : pH < 6.5 ? 'yellow' : pH < 7.5 ? 'green' : pH < 10 ? 'blue' : 'violet',
})[name];
export const R = 8.314;
export const pressure = (T, V, n = 1) => (n * R * T) / V; // kPa when V is in litres
// Reaction rate compared with 1 mol/dm3 at 20 C, for Ea = 50 kJ/mol (about double for each 10 C).
export const rateRel = (tC, c, Ea = 50000) => c * Math.exp((-Ea / R) * (1 / (tC + 273) - 1 / 293));
// Cell division: cells and chromosomes per cell after each stage, for a cell with 4 chromosomes (2 pairs).
export const DIVISION = {
  mitosis: [['interphase', 1, 4], ['prophase', 1, 4], ['metaphase', 1, 4], ['anaphase', 1, 4], ['telophase', 2, 4]],
  meiosis: [['interphase', 1, 4], ['prophase1', 1, 4], ['metaphase1', 1, 4], ['anaphase1', 1, 4], ['telophase1', 2, 2],
    ['metaphase2', 2, 2], ['anaphase2', 2, 2], ['telophase2', 4, 2]],
};
// One-gene cross: counts of AA, Aa, aa among the 4 boxes of the Punnett square.
export const cross = (p1, p2) => {
  const c = { AA: 0, Aa: 0, aa: 0 };
  for (const a of p1) for (const b of p2) c[[a, b].sort().join('')]++; // 'A' sorts before 'a'
  return c;
};

// Batch 3: Maths.
// Real roots of ax^2 + bx + c, smallest first ([] when none; one root for a = 0 lines).
export const quadRoots = (a, b, c) => {
  if (a === 0) return b === 0 ? [] : [-c / b];
  const d = b * b - 4 * a * c;
  if (d < 0) return [];
  const r = [(-b - Math.sqrt(d)) / (2 * a), (-b + Math.sqrt(d)) / (2 * a)].sort((x, y) => x - y);
  return d === 0 ? [r[0]] : r;
};
export const twoDice = (s) => (s < 2 || s > 12 ? 0 : (6 - Math.abs(s - 7)) / 36);
export const describe = (xs) => {
  const n = xs.length, s = [...xs].sort((a, b) => a - b), mean = xs.reduce((a, b) => a + b, 0) / n;
  const median = n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
  const counts = {}; for (const x of xs) counts[x] = (counts[x] || 0) + 1;
  const top = Math.max(...Object.values(counts));
  const mode = Object.keys(counts).filter((k) => counts[k] === top).map(Number).sort((a, b) => a - b);
  const sd = Math.sqrt(xs.reduce((a, x) => a + (x - mean) ** 2, 0) / n); // population standard deviation
  return { n, mean, median, mode: top > 1 ? mode : [], range: s[n - 1] - s[0], sd };
};
const rad = (d) => (d * Math.PI) / 180;
// Sum of vectors given as [magnitude, angle in degrees]: { x, y, mag, angle }.
export const addVectors = (...vs) => {
  const x = vs.reduce((a, [m, d]) => a + m * Math.cos(rad(d)), 0), y = vs.reduce((a, [m, d]) => a + m * Math.sin(rad(d)), 0);
  return { x, y, mag: Math.hypot(x, y), angle: ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360 };
};
// Left-endpoint rectangles under f from a to b.
export const riemann = (f, a, b, n) => { const h = (b - a) / n; let s = 0; for (let i = 0; i < n; i++) s += f(a + i * h) * h; return s; };
export const multiples = (k, upTo = 20) => Array.from({ length: Math.floor(upTo / k) }, (_, i) => (i + 1) * k);

// Batch 4: ICT, motion, economics, geography.
export const GATES = { AND: (a, b) => a & b, OR: (a, b) => a | b, NAND: (a, b) => 1 - (a & b), NOR: (a, b) => 1 - (a | b), XOR: (a, b) => a ^ b, NOT: (a) => 1 - a };
export const toBase = (n, b) => Math.max(0, Math.floor(n)).toString(b).toUpperCase();
// Robot on a grid facing east (0), north (1), west (2), south (3); F moves, L/R turn. Walls stop it: returns { x, y, dir, crashed }.
export const runRobot = (cmds, start, walls, size = 5) => {
  let { x, y, dir } = start;
  for (const c of cmds) {
    if (c === 'L') dir = (dir + 1) % 4;
    else if (c === 'R') dir = (dir + 3) % 4;
    else {
      const nx = x + [1, 0, -1, 0][dir], ny = y + [0, -1, 0, 1][dir];
      if (nx < 0 || ny < 0 || nx >= size || ny >= size || walls.some(([wx, wy]) => wx === nx && wy === ny)) return { x, y, dir, crashed: true };
      x = nx; y = ny;
    }
  }
  return { x, y, dir, crashed: false };
};
// Projectile from ground level, no air: time of flight, range, top height.
export const projectile = (v, deg, g = G) => { const r = (deg * Math.PI) / 180; return { T: (2 * v * Math.sin(r)) / g, range: (v * v * Math.sin(2 * r)) / g, H: (v * Math.sin(r)) ** 2 / (2 * g) }; };
// Circular orbit speed and period around a body of mass M at radius r (SI).
export const GRAV = 6.674e-11;
export const orbit = (M, r) => { const v = Math.sqrt((GRAV * M) / r); return { v, T: (2 * Math.PI * r) / v }; };
// Field of a long straight wire B = mu0 I / (2 pi r), and of a solenoid B = mu0 n I.
export const MU0 = 4e-7 * Math.PI;
export const wireField = (I, r) => (MU0 * I) / (2 * Math.PI * r);
export const solenoidField = (turnsPerM, I) => MU0 * turnsPerM * I;
// Straight-line demand Qd = a - bP and supply Qs = c + dP: equilibrium price and quantity.
export const equilibrium = (a, b, c, d) => { const P = (a - c) / (b + d); return { P, Q: a - b * P }; };

// ---- Primary labs (12 Dec 2026) ----
// Place value: hundreds, tens and ones of a whole number below 1000.
export const placeValue = (n) => [Math.floor(n / 100) % 10, Math.floor(n / 10) % 10, n % 10];
// Number bonds: every pair of whole numbers that adds up to n.
export const bonds = (n) => Array.from({ length: n + 1 }, (_, a) => [a, n - a]);
// Arrays: rows x columns that make n.
export const factorPairs = (n) => Array.from({ length: n }, (_, i) => i + 1).filter((r) => n % r === 0).map((r) => [r, n / r]);
// Repeating pattern: what comes after the first `shown` items of a pattern built from `unit`.
export const patternNext = (unit, shown) => unit[shown % unit.length];
// Symmetry on a grid `w` wide: is the set of "x,y" cells the same in a mirror down the middle?
export const symmetric = (cells, w) => [...cells].every((c) => { const [x, y] = c.split(',').map(Number); return cells.has(`${w - 1 - x},${y}`); });
// Perimeter of a set of "x,y" unit squares: sides not shared with another square.
export const perimeter = (cells) => [...cells].reduce((s, c) => {
  const [x, y] = c.split(',').map(Number);
  return s + [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => !cells.has(`${x + dx},${y + dy}`)).length;
}, 0);
// Name of an angle in degrees, 0 to 360.
export const angleName = (d) => (d === 0 ? 'zero' : d < 90 ? 'acute' : d === 90 ? 'right' : d < 180 ? 'obtuse' : d === 180 ? 'straight' : d < 360 ? 'reflex' : 'full');
// Faces, edges and corners (vertices) of solids.
export const SOLIDS = { cube: [6, 12, 8], cuboid: [6, 12, 8], prism: [5, 9, 6], pyramid: [5, 8, 5], cylinder: [3, 2, 0], cone: [2, 1, 1], sphere: [1, 0, 0] };
// Index of the biggest count, or -1 when two or more share the top (or all are 0).
export const mostOf = (counts) => { const m = Math.max(...counts); return m > 0 && counts.filter((c) => c === m).length === 1 ? counts.indexOf(m) : -1; };
// Sun and shadow of a 1 m stick at a Sri Lankan hour 6-18 (sun rises east at 6, overhead near 12, sets west at 18).
export const shadow = (hour) => {
  const elev = 90 * Math.sin((Math.PI * (hour - 6)) / 12);
  const len = elev <= 2 ? Infinity : Math.round((1 / Math.tan((elev * Math.PI) / 180)) * 100) / 100;
  return { elev: Math.round(elev), len, side: hour < 12 ? 'west' : hour > 12 ? 'east' : 'under' };
};
// Colombo average monthly rainfall (mm, about), and the season of each month (1-12).
export const RAIN = [58, 73, 128, 245, 392, 184, 121, 116, 245, 365, 414, 175];
export const season = (m) => (m <= 2 || m === 12 ? 'ne' : m <= 4 ? 'im1' : m <= 9 ? 'sw' : 'im2');
// Things to drop in water: density in g/cm3 (water is 1).
export const DROP = { wood: 0.6, stone: 2.6, coin: 7.5, leaf: 0.5, ball: 0.1, key: 8.5, coconut: 0.9, egg: 1.03, candle: 0.9, glass: 2.5 };
// Food groups: 0 energy, 1 body-building, 2 protective.
export const FOOD = { rice: 0, bread: 0, hopper: 0, kiribath: 0, manioc: 0, potato: 0, corn: 0, egg: 1, milk: 1, curd: 1, beans: 1,
  carrot: 2, tomato: 2, pumpkin: 2, brinjal: 2, okra: 2, cabbage: 2, papaya: 2, guava: 2, orange: 2, pineapple: 2 };
export const balanced = (keys) => [0, 1, 2].every((g) => keys.some((k) => FOOD[k] === g));
// Life cycles, stages in order.
export const CYCLES = { butterfly: ['egg', 'caterpillar', 'pupa', 'adult'], frog: ['egg', 'tadpole', 'froglet', 'adult'], paddy: ['seed', 'seedling', 'tillering', 'flowering', 'grain'] };
// Senses: the organ for each sense, and things we notice with them.
export const SENSES = { see: 'eyes', hear: 'ears', smell: 'nose', taste: 'tongue', touch: 'skin' };
export const SENSED = { rainbow: 'see', song: 'hear', flower: 'smell', lime: 'taste', fur: 'touch', moon: 'see', bell: 'hear', smoke: 'smell', sugar: 'taste', ice: 'touch' };
