// What happens first? Tap the pictures of a little story in the right order.
import { goal } from './index.js';
import { loadPics, picUrl, shuffle, mark } from './picks.js';

// Story: picture keys in order; captions are lab.story.<story>.1..4.
const STORIES = { morning: ['sunrise', 'toothbrush', 'hopper', 'bag'], rain: ['cloud', 'rain', 'river', 'sea'], meal: ['soap', 'plate', 'rice', 'spoon'] };

export default async function story(el, { t }) {
  const pics = await loadPics();
  const pic = (k) => pics.find((p) => p.k === k);
  let s = 'morning', got = 0;
  const done = new Set();
  el.innerHTML = `<div class="lab-row">${Object.keys(STORIES).map((k) => `<button class="btn small ghost" data-s="${k}">${t(`lab.story.${k}`)}</button>`).join('')}</div>
    <ol id="line" class="small" style="min-height:2em"></ol><div class="act-opts" id="opts"></div>
    <p class="lab-say" id="say" aria-live="polite"></p><p class="lab-goal" id="goal"></p>`;
  const q = (x) => el.querySelector(x);
  const start = (k) => {
    s = k; got = 0; q('#line').innerHTML = ''; q('#say').textContent = '';
    el.querySelectorAll('[data-s]').forEach((b) => b.classList.toggle('on', b.dataset.s === k));
    q('#opts').innerHTML = shuffle(STORIES[k].map((key, i) => [key, i])).filter(([key]) => pic(key))
      .map(([key, i]) => `<button class="btn ghost act-opt" data-i="${i}"><img class="act-pic" src="${picUrl(pic(key))}" alt="${t(`lab.story.${k}.${i + 1}`)}"><span>${t(`lab.story.${k}.${i + 1}`)}</span></button>`).join('');
    q('#opts').querySelectorAll('[data-i]').forEach((b) => (b.onclick = () => {
      const ok = Number(b.dataset.i) === got;
      mark(b, ok);
      if (!ok) { q('#say').textContent = t('lab.story.no'); return; }
      b.disabled = true; got++;
      q('#line').insertAdjacentHTML('beforeend', `<li>${t(`lab.story.${s}.${got}`)}</li>`);
      if (got === STORIES[s].length) { done.add(s); q('#say').textContent = t('lab.story.done'); goal(el, t, 'story', done.size === Object.keys(STORIES).length); }
      else q('#say').textContent = t('lab.story.next');
    }));
  };
  el.querySelectorAll('[data-s]').forEach((b) => (b.onclick = () => start(b.dataset.s)));
  goal(el, t, 'story', false);
  start(s);
}
