// Build the word: see a picture, tap its letters in order. Sinhala and Tamil letters keep their vowel signs.
import { goal } from './index.js';
import { wordLangs, loadPics, pick, picUrl, nameOf, mark } from './picks.js';
import { letters, spellTiles } from '../explore/spell.js';
import { esc, speak } from '../ui.js';

export default async function wordbuild(el, { t, lang: ui }) {
  let lang = ui;
  const pics = await loadPics();
  let all = [];
  const pool = () => (all = pics.filter((x) => { const n = letters(nameOf(x, lang)).length; return n >= 2 && n <= 5; }));
  pool();
  let right = 0, word = [], got = 0, p = null;
  el.innerHTML = `<div class="lab-row" id="wl"></div><div class="lab-row" style="justify-content:center"><img class="act-pic big" id="pic" alt=""></div>
    <p class="lab-big" id="slots" aria-live="polite"></p><div class="lab-row" id="tiles" style="justify-content:center"></div>
    <div class="lab-row"><button class="btn ghost" id="hear">${t('lab.listen.hear')}</button><button class="btn ghost" id="skip">${t('lab.wordbuild.skip')}</button></div>
    <p class="lab-say" id="say" aria-live="polite"></p><p class="lab-goal" id="goal"></p>`;
  const q = (s) => el.querySelector(s);
  const slots = () => (q('#slots').textContent = word.map((l, i) => (i < got ? l : '_')).join(' '));
  const fresh = () => {
    [p] = pick(all, 1);
    word = letters(nameOf(p, lang)); got = 0;
    q('#pic').src = picUrl(p);
    q('#say').textContent = '';
    const others = pick(all, 6).map((x) => nameOf(x, lang));
    q('#tiles').innerHTML = spellTiles(nameOf(p, lang), others, 2).map((l) => `<button class="btn ghost" data-l="${esc(l)}" style="font-size:22px;min-width:52px">${esc(l)}</button>`).join('');
    q('#tiles').querySelectorAll('[data-l]').forEach((b) => (b.onclick = () => {
      const ok = b.dataset.l === word[got];
      mark(b, ok);
      if (!ok) return;
      b.disabled = true; got++; slots();
      if (got === word.length) { right++; q('#say').textContent = t('lab.wordbuild.done', { word: nameOf(p, lang) }); speak(nameOf(p, lang), lang); goal(el, t, 'wordbuild', right >= 5); setTimeout(fresh, 1400); }
    }));
    slots();
  };
  q('#hear').onclick = () => speak(nameOf(p, lang), lang);
  q('#skip').onclick = fresh;
  wordLangs(el.querySelector('#wl'), lang, (l) => { lang = l; pool(); fresh(); });
  goal(el, t, 'wordbuild', false);
  fresh();
}
