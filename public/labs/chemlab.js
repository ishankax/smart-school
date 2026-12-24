// Chemistry lab: a school-lab bench with five experiments (indicators, neutralisation, titration, flame tests, gases),
// each with the safety notice a school lab shows. Chemistry in ./chemlab/logic.js; the small ph lab stays as it is.
import indicators from './chemlab/indicators.js';
import neutral from './chemlab/neutral.js';
import titration from './chemlab/titration.js';
import flames from './chemlab/flames.js';
import gases from './chemlab/gases.js';
if (typeof document !== 'undefined' && !document.querySelector('link[data-chemlab]')) {
  document.head.insertAdjacentHTML('beforeend', '<link rel="stylesheet" href="/labs/chemlab/chemlab.css" data-chemlab>');
}
const EXPS = { ind: indicators, neut: neutral, titr: titration, flame: flames, gas: gases };
// Safety lines for each experiment, in the order the notice shows them.
const SAFE = {
  ind: ['goggles', 'conc', 'taste', 'spill'],
  neut: ['goggles', 'conc', 'taste', 'spill'],
  titr: ['goggles', 'conc', 'taste', 'spill'],
  flame: ['goggles', 'bunsen', 'conc', 'taste'],
  gas: ['goggles', 'waft', 'heat', 'bunsen', 'spill'],
};
export default function chemlab(el, { t, lang }) {
  const k = (s, vars) => t(`lab.chemlab.${s}`, vars);
  el.classList.add('chemlab');
  el.innerHTML = `<div class="lab-row chem-exps" role="group" aria-label="${k('exp')}">${Object.keys(EXPS).map((x) =>
    `<button class="btn small ghost" data-x="${x}" aria-pressed="false">${k(`${x}.name`)}</button>`).join('')}</div>
    <p id="xhow"></p><aside class="chem-safe" id="safe" aria-label="${k('safe.title')}"></aside><div id="box"></div>`;
  const box = el.querySelector('#box');
  const open = (x) => {
    el.querySelectorAll('[data-x]').forEach((b) => { const on = b.dataset.x === x; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    el.querySelector('#xhow').textContent = k(`${x}.how`);
    el.querySelector('#safe').innerHTML = `<b>⚠ ${k('safe.title')}</b><ul>${SAFE[x].map((s) => `<li>${k(`safe.${s}`)}</li>`).join('')}</ul>`;
    box.replaceChildren();
    EXPS[x](box, { t, k, lang });
  };
  el.querySelectorAll('[data-x]').forEach((b) => (b.onclick = () => open(b.dataset.x)));
  open('ind');
}
