// Good to do? Read what a child does and choose: good to do, or not good. Kindness, honesty, cleanliness and safety.
import { goal } from './index.js';
import { shuffle, mark } from './picks.js';

// Action key -> good (true) or not good (false). Text: lab.goodhabits.a.<key>, reason: lab.goodhabits.r.<key>.
const ACTS = { share: true, truth: true, wash: true, elders: true, turn: true, thank: true, tidy: true, brush: true, water: true, animals: true,
  litter: false, fight: false, lie: false, waste: false, run: false, tease: false };

export default function goodhabits(el, { t }) {
  let queue = [], right = 0;
  el.innerHTML = `<p class="lab-big" id="act" aria-live="polite"></p>
    <div class="lab-row" style="justify-content:center"><button class="btn" data-g="1">${t('lab.goodhabits.good')}</button><button class="btn ghost" data-g="0">${t('lab.goodhabits.bad')}</button></div>
    <p class="lab-say" id="say" aria-live="polite"></p><p class="lab-goal" id="goal"></p>`;
  const q = (s) => el.querySelector(s);
  const show = () => {
    if (!queue.length) queue = shuffle(Object.keys(ACTS));
    q('#act').textContent = t(`lab.goodhabits.a.${queue[0]}`);
  };
  el.querySelectorAll('[data-g]').forEach((b) => (b.onclick = () => {
    const k = queue[0], ok = ACTS[k] === (b.dataset.g === '1');
    mark(b, ok);
    q('#say').textContent = `${ok ? t('lab.goodhabits.yes') : t('lab.goodhabits.no')} ${t(`lab.goodhabits.r.${k}`)}`;
    if (ok) right++;
    goal(el, t, 'goodhabits', right >= 10);
    queue.shift();
    setTimeout(show, 1500);
  }));
  goal(el, t, 'goodhabits', false);
  show();
}
