// First, second, third: animals in a race line; tap the one in the asked place (counting from the flag).
import { goal } from './index.js';
import { loadPics, pick, picUrl, nameOf, mark } from './picks.js';

export default async function ordinal(el, { t, lang }) {
  const all = (await loadPics()).filter((p) => p.img.includes('/animals/'));
  let line = [], want = 0, right = 0;
  el.innerHTML = `<p class="lab-big" id="ask" aria-live="polite"></p>
    <div style="display:flex;align-items:flex-end;gap:4px;overflow-x:auto;padding:6px"><span style="font-size:30px" aria-label="${t('lab.ordinal.flag')}">&#9873;</span><div id="line" style="display:flex;gap:4px"></div></div>
    <p class="lab-say" id="say" aria-live="polite"></p><p class="lab-goal" id="goal"></p>`;
  const q = (s) => el.querySelector(s);
  const fresh = () => {
    line = pick(all, 9); want = Math.floor(Math.random() * 9);
    q('#ask').textContent = t('lab.ordinal.tap', { place: t(`lab.ordinal.o${want + 1}`) });
    q('#line').innerHTML = line.map((p, i) => `<button class="btn ghost act-opt" data-i="${i}" style="padding:2px"><img src="${picUrl(p)}" alt="${nameOf(p, lang)}" style="width:48px;height:48px;object-fit:cover;border-radius:8px"></button>`).join('');
    q('#line').querySelectorAll('[data-i]').forEach((b) => (b.onclick = () => {
      const i = Number(b.dataset.i), ok = i === want;
      mark(b, ok);
      q('#say').textContent = ok ? t('lab.ordinal.yes', { name: nameOf(line[i], lang), place: t(`lab.ordinal.o${i + 1}`) }) : t('lab.ordinal.no', { place: t(`lab.ordinal.o${i + 1}`) });
      if (ok) { right++; goal(el, t, 'ordinal', right >= 6); setTimeout(fresh, 1200); }
    }));
  };
  goal(el, t, 'ordinal', false);
  fresh();
}
