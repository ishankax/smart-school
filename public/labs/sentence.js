// Make a sentence: tap the mixed-up words in the right order. Sentences are per language (lab.sentence.s1..s8).
import { goal } from './index.js';
import { shuffle, mark } from './picks.js';
import { esc, speak } from '../ui.js';

const N = 8;

export default function sentence(el, { t, lang }) {
  let right = 0, i = Math.floor(Math.random() * N), words = [], got = 0;
  el.innerHTML = `<p class="lab-big" id="built" aria-live="polite"></p><div class="lab-row" id="tiles" style="justify-content:center"></div>
    <div class="lab-row"><button class="btn ghost" id="again">${t('lab.sentence.again')}</button><button class="btn ghost" id="next">${t('lab.sentence.next')}</button></div>
    <p class="lab-say" id="say" aria-live="polite"></p><p class="lab-goal" id="goal"></p>`;
  const q = (s) => el.querySelector(s);
  const draw = () => {
    q('#built').textContent = words.slice(0, got).join(' ') || '…';
    q('#tiles').innerHTML = shuffle(words.map((w, k) => [w, k])).map(([w, k]) => `<button class="btn ghost" data-k="${k}" ${k < got ? 'disabled' : ''} style="font-size:20px">${esc(w)}</button>`).join('');
    q('#tiles').querySelectorAll('[data-k]').forEach((b) => (b.onclick = () => {
      const ok = words[Number(b.dataset.k)] === words[got];
      mark(b, ok);
      if (!ok) { q('#say').textContent = t('lab.sentence.no'); return; }
      got++; q('#say').textContent = '';
      if (got === words.length) { right++; q('#say').textContent = t('lab.sentence.yes'); speak(words.join(' '), lang); goal(el, t, 'sentence', right >= 4); }
      draw();
    }));
  };
  const start = () => { words = t(`lab.sentence.s${i + 1}`).split(/\s+/).filter(Boolean); got = 0; q('#say').textContent = ''; draw(); };
  q('#again').onclick = start;
  q('#next').onclick = () => { i = (i + 1) % N; start(); };
  goal(el, t, 'sentence', false);
  start();
}
