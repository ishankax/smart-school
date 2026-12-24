// Chemistry lab: the chemistry behind the five experiments, kept pure so test/chemlab.test.js can check it in node.
import { indicator } from '../logic.js';

// Everyday and lab substances with their usual pH.
export const SUBSTANCES = [['hcl', 1], ['lime', 2.2], ['vinegar', 2.9], ['softdrink', 3], ['tea', 5.5], ['milk', 6.6], ['water', 7],
  ['blood', 7.4], ['bakingsoda', 8.4], ['toothpaste', 9], ['soap', 10], ['limewater', 12.4], ['naoh', 13.5]];
export const INDICATORS = ['litmus', 'phenol', 'methylorange', 'universal', 'hibiscus'];
// Colour key of an indicator at a pH. Litmus, phenolphthalein and universal come from the small ph lab's table.
export const ind = (name, pH) => {
  if (name === 'methylorange') return pH < 3.1 ? 'red' : pH <= 4.4 ? 'orange' : 'yellow';
  if (name === 'hibiscus') return pH < 4 ? 'red' : pH < 6.5 ? 'pink' : pH <= 7.5 ? 'purple' : pH <= 11 ? 'green' : 'yellow';
  return indicator(name, pH);
};
export const COLOURS = { red: '#dc2626', blue: '#2563eb', purple: '#7c3aed', clear: '#eef6fb', pink: '#ec4899', faint: '#fbcfe8',
  orange: '#f97316', yellow: '#facc15', green: '#16a34a', violet: '#6d28d9' };
// The colour drawn: phenolphthalein is only faintly pink just past pH 8.2 (the titration end point), deep pink above 10.5.
export const tint = (name, pH) => {
  const c = ind(name, pH);
  return name === 'phenol' && c === 'pink' && pH < 10.5 ? 'faint' : c;
};
export const kindOf = (pH) => (pH < 7 ? 'acid' : pH > 7 ? 'base' : 'neutral');

// Titration of an acid (ca mol/dm3, va cm3) with sodium hydroxide (cb mol/dm3, vb cm3 added) at 25 C.
export const KW = 1e-14;
const p = (x) => -Math.log10(x);
export function titrationPH({ weak = false, ca, va, cb, vb, Ka = 1.8e-5 }) {
  const nA = (ca * va) / 1000, nB = (cb * vb) / 1000, V = (va + vb) / 1000, same = Math.abs(nA - nB) <= 1e-9 * nA;
  if (!weak) {
    if (same) return 7;
    const x = Math.abs(nA - nB) / V, h = x / 2 + Math.sqrt((x * x) / 4 + KW); // excess H+ or OH-, with water's own ions
    return nA > nB ? p(h) : 14 - p(h);
  }
  const start = p(Math.sqrt(Ka * ca));
  const salt = (c) => 14 - p(Math.sqrt((KW / Ka) * c)); // ethanoate ions make the solution slightly basic
  const eq = salt(nA / (va / 1000 + nA / cb));
  if (same) return eq;
  if (nB <= 0) return start;
  if (nB < nA) return Math.min(eq, Math.max(start, p(Ka) + Math.log10(nB / (nA - nB)))); // buffer region
  return Math.max(salt(nA / V), 14 - p((nB - nA) / V));
}
export const endpointVolume = (ca, va, cb) => Math.round(((ca * va) / cb) * 100) / 100;
// Temperature rise when n mol of water forms in massG of solution (57.1 kJ/mol, 4.2 J/g/K).
export const neutralHeat = (nWaterMol, massG) => (nWaterMol * 57100) / (massG * 4.2);
// An unknown acid concentration: 0.080 to 0.120 mol/dm3 in steps of 0.004.
export const pickConc = (rand = Math.random) => Math.round((0.08 + 0.004 * Math.floor(rand() * 11)) * 1000) / 1000;
// Reading to two places, as a child writes a burette reading.
export const reading = (ticks) => (ticks * 0.05).toFixed(2);

// Flame colours of metal ions (chloride salts on a nichrome loop).
export const FLAMES = [['lithium', 'crimsonred', '#dc143c'], ['sodium', 'goldenyellow', '#ffb000'], ['potassium', 'lilac', '#c8a2c8'],
  ['calcium', 'brickred', '#c0502e'], ['strontium', 'crimson', '#b0103a'], ['barium', 'applegreen', '#8db600'], ['copper', 'bluegreen', '#0d9e8f']]
  .map(([metal, colour, hex]) => ({ metal, colour, hex }));
// Unknowns come from the salts whose colours cannot be mixed up (lithium and strontium are both crimson).
export const UNKNOWNS = ['sodium', 'potassium', 'calcium', 'barium', 'copper'];

// Making and testing gases. Only one test is positive for each gas.
export const GASES = [
  { gas: 'hydrogen', test: 'burning', result: 'pop' },
  { gas: 'oxygen', test: 'glowing', result: 'relight' },
  { gas: 'carbondioxide', test: 'limewater', result: 'milky' },
  { gas: 'ammonia', test: 'litmus', result: 'blue' },
];
export const TESTS = ['burning', 'glowing', 'limewater', 'litmus'];
export const testResult = (gas, test) => (GASES.find((g) => g.gas === gas)?.test === test ? 'positive' : 'negative');
// What the child sees: the positive result, or what really happens with the wrong test.
export const observe = (gas, test) => {
  if (testResult(gas, test) === 'positive') return GASES.find((g) => g.gas === gas).result;
  if (test === 'burning') return gas === 'oxygen' ? 'brighter' : 'out';
  return 'none';
};
// Metals in dilute hydrochloric acid, most reactive first; bubbles drawn per tube.
export const REACTIVITY = [['magnesium', 'fast', 14], ['zinc', 'steady', 7], ['iron', 'slow', 2], ['copper', 'none', 0]];

// A typed number: trimmed, dot decimal only; null when it is not a number.
export const parseAnswer = (s) => {
  const v = String(s ?? '').trim();
  return /^(\d+\.?\d*|\.\d+)$/.test(v) ? Number(v) : null;
};

// Every lab.chemlab.* key the lab uses (the i18n test checks all three languages).
const EXPS = ['ind', 'neut', 'titr', 'flame', 'gas'];
const STATIC = ['name', 'short', 'how', 'goal', 'exp', 'again', 'colour', 'kind', 'acid', 'base', 'neutral', 'acids', 'bases', 'phscale',
  'safe.title', 'safe.goggles', 'safe.conc', 'safe.bunsen', 'safe.taste', 'safe.waft', 'safe.spill', 'safe.heat',
  'app.tube', 'app.rack', 'app.beaker', 'app.flask', 'app.burette', 'app.bunsen', 'app.loop', 'app.delivery', 'app.thermometer',
  'ind.pick', 'neut.add1', 'neut.add01', 'neut.added', 'neut.rise', 'neut.axis',
  'titr.hcl', 'titr.ethanoic', 'titr.fast', 'titr.slow', 'titr.drop', 'titr.record', 'titr.newflask', 'titr.initial', 'titr.final',
  'titr.titre', 'titr.rough', 'titr.reading', 'titr.mean', 'titr.answer', 'titr.check', 'titr.right', 'titr.wrong', 'titr.bad',
  'titr.why', 'titr.flaskhas', 'titr.burhas', 'titr.empty', 'titr.need', 'titr.concord', 'titr.results',
  'flame.hold', 'flame.unknown', 'flame.salt', 'flame.colour', 'flame.look', 'flame.itis', 'flame.right', 'flame.wrong', 'flame.found', 'flame.dip',
  'gas.race', 'gas.drop', 'gas.order', 'gas.yours', 'gas.ok', 'gas.notyet', 'gas.make', 'gas.test', 'gas.matched', 'gas.pick', 'gas.rate'];
export const KEYS = [...STATIC, ...EXPS.flatMap((x) => [`${x}.name`, `${x}.how`, `${x}.goal`]),
  ...SUBSTANCES.map(([s]) => `sub.${s}`), ...INDICATORS.map((i) => `indic.${i}`), ...Object.keys(COLOURS).map((c) => `c.${c}`),
  ...FLAMES.flatMap((f) => [`salt.${f.metal}`, `fc.${f.colour}`, `metal.${f.metal}`]), ...REACTIVITY.flatMap(([m, r]) => [`metal.${m}`, `rate.${r}`]),
  ...GASES.flatMap((g) => [`gasname.${g.gas}`, `make.${g.gas}`]), ...TESTS.map((x) => `test.${x}`),
  ...['pop', 'relight', 'milky', 'blue', 'brighter', 'out', 'none'].map((o) => `obs.${o}`)]
  .filter((k, i, a) => a.indexOf(k) === i).map((k) => `lab.chemlab.${k}`);
