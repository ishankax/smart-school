// Places of worship in Sri Lanka and how we behave there: name the religion of each place, then true or false.
import { goal } from './index.js';
import { loadPics, picUrl, nameOf, shuffle, mark } from './picks.js';

// Picture key -> religion. Places shared by several faiths (Kataragama, Sri Pada) are left out on purpose.
const PLACE = { 'temple-of-tooth': 'buddhist', ruwanwelisaya: 'buddhist', 'gal-vihara': 'buddhist', mihintale: 'buddhist',
  nallur: 'hindu', koneswaram: 'hindu', kovil: 'hindu', church: 'christian', mosque: 'islam' };
// Behaviour key -> true/false. Text: lab.worship.b.<key>.
const BEHAVE = { quiet: true, clean: true, respect: true, line: true, shout: false, climb: false, litter: false, laugh: false };

export default async function worship(el, { t, lang }) {
  const pics = await loadPics();
  const places = shuffle(Object.keys(PLACE).map((k) => pics.find((p) => p.k === k)).filter(Boolean));
  const rules = shuffle(Object.keys(BEHAVE));
  let i = 0, right = 0;
  el.innerHTML = `<div class="lab-row" style="justify-content:center"><figure style="margin:0;text-align:center"><img class="act-pic big" id="pic" alt=""><figcaption id="name"></figcaption></figure></div>
    <p class="lab-big" id="ask" aria-live="polite"></p><div class="lab-row" id="opts" style="justify-content:center"></div>
    <p class="lab-say" id="say" aria-live="polite"></p><p class="lab-goal" id="goal"></p>`;
  const q = (s) => el.querySelector(s);
  const after = (ok, msg) => { q('#say').textContent = msg; if (ok) right++; goal(el, t, 'worship', right >= 10); i++; setTimeout(show, 1300); };
  const show = () => {
    const n = i % (places.length + rules.length);
    if (n < places.length) {
      const p = places[n];
      q('#pic').hidden = false; q('#pic').src = picUrl(p); q('#name').textContent = nameOf(p, lang);
      q('#ask').textContent = t('lab.worship.whose');
      q('#opts').innerHTML = ['buddhist', 'hindu', 'christian', 'islam'].map((r) => `<button class="btn ghost" data-r="${r}">${t(`lab.festivals.g.${r}`)}</button>`).join('');
      q('#opts').querySelectorAll('[data-r]').forEach((b) => (b.onclick = () => { const ok = b.dataset.r === PLACE[p.k]; mark(b, ok); after(ok, ok ? t('lab.worship.yes') : t('lab.worship.no', { r: t(`lab.festivals.g.${PLACE[p.k]}`) })); }));
    } else {
      const k = rules[n - places.length];
      q('#pic').hidden = true; q('#name').textContent = '';
      q('#ask').textContent = t(`lab.worship.b.${k}`);
      q('#opts').innerHTML = `<button class="btn" data-v="1">${t('lab.worship.do')}</button><button class="btn ghost" data-v="0">${t('lab.worship.dont')}</button>`;
      q('#opts').querySelectorAll('[data-v]').forEach((b) => (b.onclick = () => { const ok = BEHAVE[k] === (b.dataset.v === '1'); mark(b, ok); after(ok, ok ? t('lab.worship.yes') : t('lab.worship.think')); }));
    }
  };
  goal(el, t, 'worship', false);
  show();
}
