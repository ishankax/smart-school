// Count them: tap each picture to count it, then choose how many there are.
import { goal } from './index.js';
import { loadPics, pick, picUrl, shuffle, mark } from './picks.js';

export default async function counting(el, { t }) {
  const all = (await loadPics()).filter((p) => ['food', 'animals', 'birds', 'insects'].includes(p.img.split('/')[1]));
  let right = 0, max = 10, n = 0, tapped = 0;
  el.innerHTML = `<div class="lab-row">${[10, 20].map((m) => `<button class="btn small ghost" data-max="${m}">${t('lab.counting.upTo', { n: m })}</button>`).join('')}</div>
    <div id="things" style="display:flex;flex-wrap:wrap;gap:6px;justify-content:center"></div>
    <p class="lab-big" id="count" aria-live="polite"></p><p class="small soft">${t('lab.counting.ask')}</p><div class="lab-row" id="opts" style="justify-content:center"></div>
    <p class="lab-say" id="say" aria-live="polite"></p><p class="lab-goal" id="goal"></p>`;
  const q = (s) => el.querySelector(s);
  const fresh = () => {
    n = 1 + Math.floor(Math.random() * max); tapped = 0;
    const [p] = pick(all, 1);
    q('#things').innerHTML = Array.from({ length: n }, (_, i) => `<button class="btn ghost" data-i="${i}" style="padding:2px;position:relative"><img src="${picUrl(p)}" alt="" style="width:46px;height:46px;object-fit:cover;border-radius:8px"><b class="cnt" style="position:absolute;top:0;right:4px"></b></button>`).join('');
    q('#things').querySelectorAll('[data-i]').forEach((b) => (b.onclick = () => { if (b.dataset.c) return; b.dataset.c = ++tapped; b.querySelector('.cnt').textContent = tapped; b.style.opacity = 0.6; q('#count').textContent = tapped; }));
    const opts = new Set([n]);
    while (opts.size < 4) opts.add(Math.max(1, n + Math.floor(Math.random() * 7) - 3));
    q('#opts').innerHTML = shuffle([...opts]).map((v) => `<button class="btn ghost" data-v="${v}" style="font-size:22px;min-width:56px">${v}</button>`).join('');
    q('#opts').querySelectorAll('[data-v]').forEach((b) => (b.onclick = () => {
      const ok = Number(b.dataset.v) === n;
      mark(b, ok);
      q('#say').textContent = ok ? t('lab.counting.yes', { n }) : t('lab.counting.no');
      if (ok) { right++; goal(el, t, 'counting', right >= 5); setTimeout(fresh, 1100); }
    }));
    q('#count').textContent = ''; q('#say').textContent = '';
  };
  el.querySelectorAll('[data-max]').forEach((b) => (b.onclick = () => { max = Number(b.dataset.max); el.querySelectorAll('[data-max]').forEach((x) => x.classList.toggle('on', x === b)); fresh(); }));
  el.querySelector('[data-max="10"]').classList.add('on');
  goal(el, t, 'counting', false);
  fresh();
}
