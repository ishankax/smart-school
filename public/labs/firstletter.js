// First letter: which letter does this picture's name start with?
import { goal } from './index.js';
import { wordLangs, loadPics, pick, picUrl, nameOf, shuffle, mark } from './picks.js';
import { letters } from '../explore/spell.js';
import { esc, speak } from '../ui.js';

export default async function firstletter(el, { t, lang: ui }) {
  let lang = ui;
  const all = await loadPics();
  const first = (p) => letters(nameOf(p, lang))[0];
  let right = 0, p = null;
  el.innerHTML = `<div class="lab-row" id="wl"></div><div class="lab-row" style="justify-content:center"><img class="act-pic big" id="pic" alt=""></div>
    <p class="small soft" style="text-align:center">${t('lab.firstletter.ask')}</p><div class="lab-row" id="opts" style="justify-content:center"></div>
    <p class="lab-say" id="say" aria-live="polite"></p><p class="lab-goal" id="goal"></p>`;
  const q = (s) => el.querySelector(s);
  const fresh = () => {
    [p] = pick(all, 1);
    const want = first(p);
    const opts = [want];
    for (const x of shuffle(all)) { const l = first(x); if (l && !opts.includes(l)) opts.push(l); if (opts.length === 4) break; }
    q('#pic').src = picUrl(p); q('#pic').alt = '';
    q('#say').textContent = '';
    q('#opts').innerHTML = shuffle(opts).map((l) => `<button class="btn ghost" data-l="${esc(l)}" style="font-size:26px;min-width:60px">${esc(l)}</button>`).join('');
    q('#opts').querySelectorAll('[data-l]').forEach((b) => (b.onclick = () => {
      const ok = b.dataset.l === want;
      mark(b, ok);
      q('#say').textContent = ok ? t('lab.firstletter.yes', { word: nameOf(p, lang), letter: want }) : t('lab.firstletter.no');
      if (ok) { right++; speak(nameOf(p, lang), lang); goal(el, t, 'firstletter', right >= 8); setTimeout(fresh, 1200); }
    }));
  };
  wordLangs(el.querySelector('#wl'), lang, (l) => { lang = l; fresh(); });
  goal(el, t, 'firstletter', false);
  fresh();
}
