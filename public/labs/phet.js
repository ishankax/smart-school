// PhET virtual labs (University of Colorado Boulder, CC BY 4.0) for units our own labs do not cover.
// langs: languages each sim is translated into (checked 11 Dec 2026 against the sim files); others open in English.
const P = (sim, langs, grades, subject, units) => ({ id: `phet-${sim}`, phet: sim, langs, grades, subject, units });

export const phetLabs = (u) => [
  // Primary (Grades 1-5), added 12 Dec 2026
  P('fractions-intro', ['si', 'ta'], [3, 4, 5], 'mathematics', [...u(3, 'mathematics', 2018, 10), ...u(4, 'mathematics', 2019, 7), ...u(5, 'mathematics', 2020, 17)]),
  P('build-a-fraction', ['si', 'ta'], [4, 5], 'mathematics', [...u(4, 'mathematics', 2019, 7), ...u(5, 'mathematics', 2020, 17)]),
  P('area-builder', ['si', 'ta'], [4, 5], 'mathematics', [...u(4, 'mathematics', 2019, 35), ...u(5, 'mathematics', 2020, 16, 30)]),
  P('arithmetic', [], [3, 4, 5], 'mathematics', [...u(3, 'mathematics', 2018, 7, 20, 32), ...u(4, 'mathematics', 2019, 6, 20, 30), ...u(5, 'mathematics', 2020, 5, 12)]),
  P('make-a-ten', [], [1, 2], 'mathematics', [...u(1, 'mathematics', 2026, 17, 22, 24), ...u(1, 'mathematics', 2016, 24, 26, 32), ...u(2, 'mathematics', 2016, 6, 14)]),
  P('number-play', [], [1, 2], 'mathematics', [...u(1, 'mathematics', 2026, 7, 8, 9, 11), ...u(1, 'mathematics', 2016, 8, 9, 15, 16, 21, 28), ...u(2, 'mathematics', 2016, 4, 10)]),
  P('number-compare', [], [1, 2], 'mathematics', [...u(1, 'mathematics', 2026, 10), ...u(1, 'mathematics', 2016, 25), ...u(2, 'mathematics', 2016, 29)]),
  P('balancing-act', [], [4, 5], 'mathematics', [...u(4, 'mathematics', 2019, 14, 27), ...u(5, 'mathematics', 2020, 10, 28)]),
  P('mean-share-and-balance', [], [5], 'mathematics', u(5, 'mathematics', 2020, 14, 29)),
  P('energy-skate-park-basics', [], [7, 9, 12], 'science', [...u(7, 'science', 'current', 6), ...u(9, 'science', 'current', 3), ...u(12, 'sft', 'current', 6)]),
  P('energy-forms-and-changes', ['ta'], [7, 9], 'science', [...u(7, 'science', 'current', 6), ...u(9, 'science', 'current', 3)]),
  P('states-of-matter', ['ta'], [7, 9, 12], 'science',
    [...u(7, 'science', 'current', 5), ...u(9, 'science', 'current', 4), ...u(12, 'physics', 'current', 4), ...u(12, 'chemistry', 'current', 4)]),
  P('bending-light', [], [9, 12], 'science', [...u(9, 'science', 'current', 6), ...u(12, 'physics', 'current', 3)]),
  P('isotopes-and-atomic-mass', [], [12], 'chemistry', u(12, 'chemistry', 'current', 1)),
  P('molecule-shapes', ['si', 'ta'], [12], 'chemistry', u(12, 'chemistry', 'current', 2)),
  P('build-a-molecule', ['ta'], [12], 'chemistry', u(12, 'chemistry', 'current', 2, 7)),
  P('balancing-chemical-equations', [], [12], 'chemistry', u(12, 'chemistry', 'current', 3)),
  P('reactants-products-and-leftovers', [], [12], 'chemistry', u(12, 'chemistry', 'current', 3)),
  P('molarity', ['si', 'ta'], [12], 'chemistry', u(12, 'chemistry', 'current', 3)),
  P('concentration', [], [12], 'chemistry', u(12, 'chemistry', 'current', 3)),
  P('acid-base-solutions', ['si', 'ta'], [13], 'chemistry', u(13, 'chemistry', 'current', 2)),
  P('natural-selection', ['ta'], [12], 'biology', u(12, 'biology', 'current', 6)),
  P('gene-expression-essentials', ['ta'], [13], 'biology', u(13, 'biology', 'current', 6, 7)),
  P('greenhouse-effect', [], [12, 13], 'geography', [...u(12, 'geography', 'current', 4, 6), ...u(13, 'biology', 'current', 11)]),
  P('wave-interference', [], [12], 'physics', u(12, 'physics', 'current', 3)),
  P('masses-and-springs', ['ta'], [12], 'physics', u(12, 'physics', 'current', 3)),
  P('gravity-force-lab', ['si', 'ta'], [13], 'physics', u(13, 'physics', 'current', 1)),
  P('coulombs-law', ['ta'], [13], 'physics', u(13, 'physics', 'current', 2)),
  P('capacitor-lab-basics', ['ta'], [13], 'physics', u(13, 'physics', 'current', 2)),
  P('faradays-law', ['si', 'ta'], [13], 'physics', u(13, 'physics', 'current', 3)),
  P('hookes-law', [], [13], 'physics', [...u(13, 'physics', 'current', 6), ...u(13, 'sft', 'current', 2)]),
  P('under-pressure', ['si', 'ta'], [13], 'physics', u(13, 'sft', 'current', 3)),
];

export const phetUrl = (sim, lang, langs) => `https://phet.colorado.edu/sims/html/${sim}/latest/${sim}_all.html?locale=${langs.includes(lang) ? lang : 'en'}`;

export default function phet(el, { t, lang, lab }) {
  const url = phetUrl(lab.phet, lang, lab.langs);
  el.innerHTML = `${lang !== 'en' && !lab.langs.includes(lang) ? `<p class="lab-goal">${t('lab.phet.english')}</p>` : ''}
    <div style="position:relative;width:100%;aspect-ratio:4/3;max-height:80vh">
      <iframe src="${url}" title="${t(`lab.phet.${lab.phet}`)}" loading="lazy" allowfullscreen
        style="position:absolute;inset:0;width:100%;height:100%;border:0;border-radius:12px"></iframe></div>
    <div class="lab-row"><a class="btn ghost" href="${url}" target="_blank" rel="noopener">${t('lab.phet.full')}</a></div>
    <p class="small soft">${t('lab.phet.credit')} <a href="https://phet.colorado.edu" target="_blank" rel="noopener">phet.colorado.edu</a>, CC BY 4.0.</p>`;
}
