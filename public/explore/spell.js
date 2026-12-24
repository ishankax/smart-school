// Spelling and tracing logic (no DOM, tested in test/spell.test.js).

const seg = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

// Whole letters: a Sinhala or Tamil consonant stays with its vowel sign or hal mark. English is lower case.
export const letters = (word) => [...seg.segment(word.toLowerCase().replace(/[\s'-]/g, ''))].map((s) => s.segment);

const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

// The word's letters plus `decoys` letters taken from other words (never a letter the word already has), shuffled.
export function spellTiles(word, others, decoys = 2) {
  const own = letters(word);
  const pool = shuffle([...new Set(others.flatMap(letters))].filter((l) => !own.includes(l)));
  return shuffle([...own, ...pool.slice(0, decoys)]);
}

// mask: pixels of the letter; zone: the letter grown by a margin; stroke: pixels the child drew (all 0/1 arrays).
// cover: share of the letter drawn over; outside: share of the drawing that left the zone.
export function traceScore(mask, zone, stroke) {
  let inMask = 0, hit = 0, drawn = 0, out = 0;
  for (let i = 0; i < mask.length; i++) {
    if (mask[i]) { inMask++; if (stroke[i]) hit++; }
    if (stroke[i]) { drawn++; if (!zone[i]) out++; }
  }
  return { cover: inMask ? hit / inMask : 0, outside: drawn ? out / drawn : 1 };
}

export const traced = (s) => s.cover >= 0.6 && s.outside <= 0.3;
