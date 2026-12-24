// Our five senses: which part of the body notices each thing? Tap the right sense for the thing shown.
import { goal } from './index.js';
import { SENSES, SENSED } from './logic.js';

export default function senses(el, { t }) {
  const right = new Set();
  let thing = '';
  el.innerHTML = `<p class="lab-big" id="thing" aria-live="polite"></p><div class="lab-row" id="opts"></div>
    <p class="lab-say" id="say" aria-live="polite"></p><div class="lab-nums">${Object.entries(SENSES).map(([s, o]) => `<span>${t(`lab.senses.${s}`)}: <b>${t(`lab.senses.${o}`)}</b></span>`).join('')}</div>
    <p class="lab-goal" id="goal"></p>`;
  const q = (s) => el.querySelector(s);
  const fresh = () => {
    const left = Object.keys(SENSED).filter((k) => !right.has(k) && k !== thing);
    thing = (left.length ? left : Object.keys(SENSED))[Math.floor(Math.random() * (left.length || Object.keys(SENSED).length))];
    q('#thing').textContent = t('lab.senses.q', { thing: t(`lab.senses.${thing}`) });
  };
  q('#opts').innerHTML = Object.keys(SENSES).map((s) => `<button class="btn ghost" data-s="${s}">${t(`lab.senses.${SENSES[s]}`)}</button>`).join('');
  el.querySelectorAll('[data-s]').forEach((b) => (b.onclick = () => {
    const ok = SENSED[thing] === b.dataset.s;
    q('#say').textContent = ok ? t('lab.senses.yes', { sense: t(`lab.senses.${b.dataset.s}`) }) : t('lab.senses.no');
    if (ok) { right.add(thing); setTimeout(fresh, 900); }
    goal(el, t, 'senses', right.size >= 8);
  }));
  goal(el, t, 'senses', false);
  fresh();
}
