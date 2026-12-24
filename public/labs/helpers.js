// People who help us: see a thing they use at work and choose who uses it.
import { goal } from './index.js';
import { loadPics, picUrl, nameOf, shuffle, mark } from './picks.js';

// Picture key -> helper. Text: lab.helpers.<helper>, where they work: lab.helpers.w.<helper>.
const TOOL = { stethoscope: 'doctor', ambulance: 'doctor', 'fire-engine': 'firefighter', blackboard: 'teacher', chalk: 'teacher',
  tractor: 'farmer', 'paddy-field': 'farmer', boat: 'fisher', oruwa: 'fisher', bus: 'driver', lorry: 'driver', toolbox: 'mechanic', broom: 'cleaner', library: 'librarian' };
const HELPERS = [...new Set(Object.values(TOOL))];

export default async function helpers(el, { t, lang }) {
  const pics = await loadPics();
  const items = Object.keys(TOOL).map((k) => pics.find((p) => p.k === k)).filter(Boolean);
  let queue = [], right = 0;
  el.innerHTML = `<div class="lab-row" style="justify-content:center"><figure style="margin:0;text-align:center"><img class="act-pic big" id="pic" alt=""><figcaption id="name"></figcaption></figure></div>
    <p class="lab-big">${t('lab.helpers.ask')}</p><div class="lab-row" id="opts" style="justify-content:center"></div>
    <p class="lab-say" id="say" aria-live="polite"></p><p class="lab-goal" id="goal"></p>`;
  const q = (s) => el.querySelector(s);
  const show = () => {
    if (!queue.length) queue = shuffle(items);
    const p = queue[0], want = TOOL[p.k];
    q('#pic').src = picUrl(p); q('#name').textContent = nameOf(p, lang); q('#say').textContent = '';
    const opts = shuffle([want, ...shuffle(HELPERS.filter((h) => h !== want)).slice(0, 3)]);
    q('#opts').innerHTML = opts.map((h) => `<button class="btn ghost" data-h="${h}">${t(`lab.helpers.${h}`)}</button>`).join('');
    q('#opts').querySelectorAll('[data-h]').forEach((b) => (b.onclick = () => {
      const ok = b.dataset.h === want;
      mark(b, ok);
      q('#say').textContent = ok ? t('lab.helpers.yes', { who: t(`lab.helpers.${want}`), where: t(`lab.helpers.w.${want}`) }) : t('lab.helpers.no');
      if (ok) { right++; goal(el, t, 'helpers', right >= 8); queue.shift(); setTimeout(show, 1600); }
    }));
  };
  goal(el, t, 'helpers', false);
  show();
}
