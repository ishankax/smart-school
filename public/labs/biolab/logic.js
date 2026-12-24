// Biology lab: pure rules for the microscope, the slides, slide preparation and the food tests (no DOM).
export const EYEPIECE = 10;
export const OBJECTIVES = [4, 10, 40];
export const totalMag = (obj) => obj * EYEPIECE;
/** Field of view diameter in mm: 4.5 mm at 40x, 1.8 mm at 100x, 0.45 mm at 400x. */
export const fov = (mag) => (4.5 * 40) / mag;
/** Size of one cell from how many fit across the field. */
export const estimate = (fovMm, across) => fovMm / across;
// Focus: stage position = coarse (0..20, whole steps) + fine / 10 (fine 0..10). The lenses are parfocal: the best
// position is the slide's own one plus a small shift per objective, so a fine touch is needed after changing lens.
export const COARSE = [0, 20];
export const FINE = [0, 10];
export const SHIFT = { 4: 0, 10: 0.1, 40: -0.15 };
export const bestFocus = (slide, obj) => SLIDES[slide].focus + (SHIFT[obj] || 0);
/** Blur in px (0..8) from how far the stage is from the best focus. */
export const blur = (coarse, fine, best) => Math.min(8, Math.abs(coarse + fine / 10 - best) * 8);
export const sharp = (b) => b < 0.6;
export const focusState = (b) => (sharp(b) ? 'sharp' : b < 3 ? 'soft' : 'blurred');
/** School rule: at high power use only the fine focus, or the objective can crack the slide. */
export const coarseAllowed = (obj) => obj < 40;
/** Light 0..100 and diaphragm 0..1 (open part) to a brightness 0..1. */
export const brightness = (light, diaphragm = 1) => Math.max(0, Math.min(1, (light / 100) * (0.3 + 0.7 * diaphragm)));
// Slides: stain, the parts children label, the size they measure (mm) and the stage position of best focus.
export const SLIDES = {
  onion: { stain: 'iodine', parts: ['cellwall', 'nucleus', 'cytoplasm', 'vacuole'], size: 0.25, focus: 12.5 },
  cheek: { stain: 'methylene', parts: ['membrane', 'nucleus', 'cytoplasm'], size: 0.06, focus: 11.5 },
  leaf: { stain: 'safranin', parts: ['cuticle', 'upperepidermis', 'palisade', 'spongy', 'stoma', 'guardcell', 'xylem', 'phloem'], size: 0.3, focus: 13.5 },
  blood: { stain: 'leishman', parts: ['redcell', 'whitecell', 'platelet', 'plasma'], size: 0.0075, focus: 10.5 },
};
/** Preparation steps in order; leaf sections and blood smears come ready-made from the school. */
export const PREP = {
  onion: ['peel', 'water', 'iodine', 'cover', 'blot'],
  cheek: ['scrape', 'smear', 'blue', 'cover'],
  leaf: ['ready'],
  blood: ['ready'],
};
/** The next preparation step is right only when it is the one wanted after `done` right taps. */
export const prepNext = (slide, done, step) => PREP[slide][done] === step;
// Food samples and what they contain (sugar = reducing sugar; table sugar is sucrose, a non-reducing sugar).
export const FOODS = {
  starch: { has: ['starch'] },
  rice: { has: ['starch'] },
  glucose: { has: ['sugar'] },
  sucrose: { has: [] },
  egg: { has: ['protein'] },
  oil: { has: ['fat'] },
  milk: { has: ['sugar', 'protein', 'fat'], benedict: 'orange' },
  banana: { has: ['sugar', 'starch'], benedict: 'orange' },
  dhal: { has: ['starch', 'protein'] },
  groundnut: { has: ['protein', 'fat'] },
};
// Each test: the nutrient it finds, its start colour and its positive colour.
export const TESTS = {
  iodine: { finds: 'starch', start: 'yellowbrown', yes: 'blueblack' },
  benedict: { finds: 'sugar', start: 'blue', yes: 'brickred', heat: true },
  biuret: { finds: 'protein', start: 'blue', yes: 'violet' },
  sudan: { finds: 'fat', start: 'red', yes: 'redlayer', no: 'nolayer' },
};
export const NUTRIENTS = ['starch', 'sugar', 'protein', 'fat'];
export const positive = (food, test) => FOODS[food].has.includes(TESTS[test].finds);
/** Colour key seen in the tube. Benedict's changes only after heating in a water bath. */
export function foodResult(food, test, heated = false) {
  const x = TESTS[test];
  if (x.heat && !heated) return x.start;
  if (!positive(food, test)) return x.no || x.start;
  return (test === 'benedict' && FOODS[food].benedict) || x.yes;
}
export const COLOURS = {
  yellowbrown: '#c58b2a', blueblack: '#1e1b4b', blue: '#3b82f6', orange: '#f97316', brickred: '#b4431e',
  violet: '#7c3aed', red: '#e4573d', redlayer: '#e4573d', nolayer: '#f3b0a4',
};
/** Table cell answer: '+' when the nutrient is in the food. */
export const tableAnswer = (food, nutrient) => (FOODS[food].has.includes(nutrient) ? '+' : '-');
/** Rows filled in fully and correctly. */
export const rowsRight = (table) => Object.keys(FOODS).filter((f) => NUTRIENTS.every((n) => table[`${f}.${n}`] === tableAnswer(f, n)));
/** Small seeded random (mulberry32) so a slide looks the same every time. */
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}
export const EXPERIMENTS = ['use', 'prep', 'look', 'label', 'food'];
export const SCOPE = ['eyepiece', 'nosepiece', 'objective', 'stage', 'clip', 'mirror', 'coarse', 'fine', 'arm', 'base'];
const UI = ['name', 'short', 'how', 'goal', 'done', 'mag', 'fov', 'focus', 'light', 'obj', 'pickSlide', 'sharp', 'soft', 'blurred',
  'dark', 'noCoarse', 'lowFirst', 'closeup', 'scope', 'view', 'tapPart', 'measure.ask', 'measure.go', 'measure.est', 'measure.real',
  'measure.bad', 'path.4', 'path.10', 'path.40', 'prep.pick', 'prep.tap', 'prep.made', 'prep.readyMade', 'prep.slide',
  'label.tap', 'label.wrong', 'label.again', 'label.done', 'label.pick', 'food.pickFood', 'food.pickTest', 'food.heat', 'food.heated',
  'food.notHeated', 'food.start', 'food.result', 'food.tube', 'food.table', 'food.tableHow', 'food.first', 'food.food',
  'safe.title', 'safe.bath', 'safe.bud', 'safe.stain', 'safe.wash', 'safe.eat'];
/** Every lab.biolab.* key the lab uses (for the en/si/ta test). */
export const KEYS = [...new Set([
  ...UI,
  ...EXPERIMENTS.flatMap((e) => [`exp.${e}`, `${e}.how`, `${e}.goal`]),
  ...SCOPE.map((p) => `part.${p}`),
  ...Object.keys(SLIDES).flatMap((s) => [`slide.${s}`, `notice.${s}`, `measure.${s}`]),
  ...new Set(Object.values(SLIDES).flatMap((s) => s.parts.map((p) => `p.${p}`))),
  ...new Set(Object.values(PREP).flat().map((p) => `prep.${p}`)),
  ...Object.keys(FOODS).map((f) => `food.${f}`),
  ...Object.keys(TESTS).map((x) => `test.${x}`),
  ...NUTRIENTS.map((n) => `nutrient.${n}`),
  ...Object.keys(COLOURS).map((c) => `colour.${c}`),
])].map((k) => `lab.biolab.${k}`);
