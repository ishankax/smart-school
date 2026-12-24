// Sort the pictures into two groups: living or not living, home or school, animals or birds, fruits or vegetables.
import { goal } from './index.js';
import { loadPics, pick, picUrl, nameOf, setOf } from './picks.js';

const MODES = {
  living: [['animals', 'birds', 'water', 'insects', 'plants'], ['home', 'school', 'transport']],
  homeschool: [['home'], ['school']],
  animalsbirds: [['animals'], ['birds']],
  foodveg: [['food'], ['vegetables']],
};

export default async function picsort(el, { t, lang }) {
  const all = await loadPics();
  let mode = 'living', queue = [], right = 0;
  const done = new Set();
  el.innerHTML = `<div class="lab-row">${Object.keys(MODES).map((m) => `<button class="btn small ghost" data-m="${m}">${t(`lab.picsort.${m}`)}</button>`).join('')}</div>
    <div class="lab-row" style="justify-content:center"><figure style="margin:0;text-align:center"><img class="act-pic big" id="pic" alt=""><figcaption id="name"></figcaption></figure></div>
    <div class="lab-row" style="justify-content:center"><button class="btn" data-g="0" id="g0"></button><button class="btn" data-g="1" id="g1"></button></div>
    <p class="lab-say" id="say" aria-live="polite"></p><p class="lab-goal" id="goal"></p>`;
  const q = (s) => el.querySelector(s);
  const show = () => {
    const p = queue[0];
    if (!p) { done.add(mode); q('#say').textContent = t('lab.picsort.all', { n: right }); goal(el, t, 'picsort', done.size >= 2); return; }
    q('#pic').src = picUrl(p); q('#name').textContent = nameOf(p, lang);
  };
  const start = (m) => {
    mode = m; right = 0;
    const [a, b] = MODES[m];
    queue = pick(all.filter((p) => a.includes(setOf(p))), 5).concat(pick(all.filter((p) => b.includes(setOf(p))), 5)).sort(() => Math.random() - 0.5);
    q('#g0').textContent = t(`lab.picsort.${m}0`); q('#g1').textContent = t(`lab.picsort.${m}1`);
    el.querySelectorAll('[data-m]').forEach((x) => x.classList.toggle('on', x.dataset.m === m));
    q('#say').textContent = '';
    show();
  };
  el.querySelectorAll('[data-g]').forEach((b) => (b.onclick = () => {
    const p = queue[0];
    if (!p) return;
    const ok = MODES[mode][Number(b.dataset.g)].includes(setOf(p));
    q('#say').textContent = ok ? t('lab.picsort.yes') : t('lab.picsort.no', { name: nameOf(p, lang), group: t(`lab.picsort.${mode}${1 - Number(b.dataset.g)}`) });
    if (ok) right++;
    queue.shift();
    setTimeout(show, ok ? 400 : 1200);
  }));
  el.querySelectorAll('[data-m]').forEach((b) => (b.onclick = () => start(b.dataset.m)));
  goal(el, t, 'picsort', false);
  start(mode);
}
