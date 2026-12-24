// Listen and find: hear a word (or show it), tap the right picture out of four.
import { goal } from './index.js';
import { wordLangs, loadPics, pick, picBtn, nameOf, mark } from './picks.js';
import { speak } from '../ui.js';

export default async function listen(el, { t, lang: ui }) {
  let lang = ui;
  const all = await loadPics();
  let right = 0, want = null;
  el.innerHTML = `<div class="lab-row" id="wl"></div><div class="lab-row"><button class="btn" id="hear">${t('lab.listen.hear')}</button><button class="btn ghost" id="show">${t('lab.listen.show')}</button></div>
    <p class="lab-big" id="word" aria-live="polite"></p><div class="act-opts" id="opts"></div>
    <p class="lab-say" id="say" aria-live="polite"></p><p class="lab-goal" id="goal"></p>`;
  const q = (s) => el.querySelector(s);
  const fresh = () => {
    const four = pick(all, 4);
    want = four[0];
    q('#word').textContent = '';
    q('#opts').innerHTML = pick(four, 4).map((p) => picBtn(p, lang, `data-k="${p.k}"`, false)).join('');
    q('#opts').querySelectorAll('[data-k]').forEach((b) => (b.onclick = () => {
      const ok = b.dataset.k === want.k;
      mark(b, ok);
      q('#say').textContent = ok ? t('lab.listen.yes', { word: nameOf(want, lang) }) : t('lab.listen.no');
      if (ok) { right++; goal(el, t, 'listen', right >= 8); setTimeout(fresh, 900); }
    }));
    if (!speak(nameOf(want, lang), lang)) q('#word').textContent = nameOf(want, lang);
  };
  q('#hear').onclick = () => { if (!speak(nameOf(want, lang), lang)) q('#word').textContent = nameOf(want, lang); };
  q('#show').onclick = () => (q('#word').textContent = nameOf(want, lang));
  wordLangs(el.querySelector('#wl'), lang, (l) => { lang = l; fresh(); });
  goal(el, t, 'listen', false);
  fresh();
}
