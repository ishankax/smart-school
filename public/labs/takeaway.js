// Take away: tap to take some fruits away, then say how many are left.
import { goal } from './index.js';
import { loadPics, pick, picUrl, shuffle, mark } from './picks.js';

export default async function takeaway(el, { t }) {
  const all = (await loadPics()).filter((p) => p.img.includes('/food/'));
  let n = 0, m = 0, gone = 0, right = 0;
  el.innerHTML = `<p class="lab-big" id="ask" aria-live="polite"></p><div id="things" style="display:flex;flex-wrap:wrap;gap:6px;justify-content:center"></div>
    <p class="lab-big" id="sum"></p><div class="lab-row" id="opts" style="justify-content:center"></div>
    <p class="lab-say" id="say" aria-live="polite"></p><p class="lab-goal" id="goal"></p>`;
  const q = (s) => el.querySelector(s);
  const answer = () => {
    q('#sum').textContent = `${n} - ${m} = ?`;
    const opts = new Set([n - m]);
    while (opts.size < 4) opts.add(Math.max(0, n - m + Math.floor(Math.random() * 5) - 2));
    q('#opts').innerHTML = shuffle([...opts]).map((v) => `<button class="btn ghost" data-v="${v}" style="font-size:22px;min-width:56px">${v}</button>`).join('');
    q('#opts').querySelectorAll('[data-v]').forEach((b) => (b.onclick = () => {
      const ok = Number(b.dataset.v) === n - m;
      mark(b, ok);
      q('#say').textContent = ok ? t('lab.takeaway.yes', { n, m, r: n - m }) : t('lab.takeaway.no');
      if (ok) { q('#sum').textContent = `${n} - ${m} = ${n - m}`; right++; goal(el, t, 'takeaway', right >= 5); setTimeout(fresh, 1500); }
    }));
  };
  const fresh = () => {
    n = 3 + Math.floor(Math.random() * 8); m = 1 + Math.floor(Math.random() * (n - 1)); gone = 0;
    const [p] = pick(all, 1);
    q('#ask').textContent = t('lab.takeaway.ask', { n, m });
    q('#sum').textContent = ''; q('#opts').innerHTML = ''; q('#say').textContent = '';
    q('#things').innerHTML = Array.from({ length: n }, (_, i) => `<button class="btn ghost" data-i="${i}" style="padding:2px"><img src="${picUrl(p)}" alt="" style="width:50px;height:50px;object-fit:cover;border-radius:8px"></button>`).join('');
    q('#things').querySelectorAll('[data-i]').forEach((b) => (b.onclick = () => {
      if (b.disabled || gone >= m) return;
      b.disabled = true; b.style.opacity = 0.2; b.style.transform = 'scale(.7)'; gone++;
      if (gone === m) answer();
    }));
  };
  goal(el, t, 'takeaway', false);
  fresh();
}
