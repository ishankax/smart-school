// Optics bench: five experiments (plane mirror, curved mirrors, lenses, refraction, prism) on one bench.
// Each experiment lives in ./opticsbench/<name>.js; the maths is in ./opticsbench/logic.js.
import plane from './opticsbench/plane.js';
import mirrors from './opticsbench/mirrors.js';
import lenses from './opticsbench/lenses.js';
import refraction from './opticsbench/refraction.js';
import prism from './opticsbench/prism.js';
import { EXPERIMENTS } from './opticsbench/logic.js';
const RUN = { plane, mirrors, lenses, refraction, prism };
// Own stylesheet, so the lab needs no edits to style.css.
if (typeof document !== 'undefined' && !document.querySelector('link[data-opticsbench]')) {
  document.head.insertAdjacentHTML('beforeend', '<link rel="stylesheet" href="/labs/opticsbench/opticsbench.css" data-opticsbench>');
}
export default function opticsbench(el, { t }) {
  el.innerHTML = `<div class="ob"><div class="lab-row ob-pick" role="group" aria-label="${t('lab.opticsbench.pick')}">${EXPERIMENTS.map((k) =>
    `<button type="button" class="btn ghost" data-x="${k}" aria-pressed="false">${t(`lab.opticsbench.${k}.name`)}<span class="ob-tick" aria-hidden="true"></span></button>`).join('')}</div>
    <p class="soft" id="ob-how"></p><div id="ob-x"></div><p class="lab-goal" id="ob-all"></p></div>`;
  const done = new Set(), box = el.querySelector('#ob-x'), all = el.querySelector('#ob-all');
  const btn = (k) => el.querySelector(`[data-x="${k}"]`);
  const score = () => {
    const met = done.size === EXPERIMENTS.length;
    all.textContent = `${t('lab.opticsbench.goal')} ${done.size}/${EXPERIMENTS.length}${met ? ` ✓ ${t('lab.goalMet')}` : ''}`;
    all.classList.toggle('met', met);
  };
  const open = (k) => {
    for (const x of EXPERIMENTS) { btn(x).classList.toggle('on', x === k); btn(x).setAttribute('aria-pressed', x === k); }
    el.querySelector('#ob-how').textContent = t(`lab.opticsbench.${k}.how`);
    box.replaceChildren();
    RUN[k](box, { t, met: () => { if (done.has(k)) return; done.add(k); btn(k).querySelector('.ob-tick').textContent = ' ✓'; score(); } });
  };
  el.querySelectorAll('[data-x]').forEach((b) => (b.onclick = () => open(b.dataset.x)));
  score();
  open(EXPERIMENTS[0]);
}
