// Festivals of Sri Lanka by month, for all religions. Tap a festival to learn about it, or find its month.
// Islamic festivals follow the moon calendar and move about 11 days earlier each year, so they have no fixed month.
import { goal } from './index.js';
import { mark } from './picks.js';

// Festival: [months (1-12), group]. Text keys: lab.festivals.f.<key> (name), lab.festivals.i.<key> (about).
const FEST = {
  pongal: [[1], 'hindu'], duruthu: [[1], 'buddhist'], independence: [[2], 'all'], shivaratri: [[2, 3], 'hindu'], easter: [[3, 4], 'christian'],
  newyear: [[4], 'all'], vesak: [[5], 'buddhist'], poson: [[6], 'buddhist'], esala: [[7, 8], 'buddhist'], nallur: [[8], 'hindu'],
  deepavali: [[10, 11], 'hindu'], christmas: [[12], 'christian'], unduvap: [[12], 'buddhist'], ramadan: [[], 'islam'], hajj: [[], 'islam'],
};
const COL = { buddhist: '#f59e0b', hindu: '#ef4444', christian: '#3b82f6', islam: '#16a34a', all: '#6b7280' };

export default function festivals(el, { t, lang }) {
  const loc = { si: 'si-LK', ta: 'ta-LK', en: 'en-GB' }[lang] || 'en-GB';
  const mName = (m) => new Intl.DateTimeFormat(loc, { month: 'long' }).format(new Date(2026, m - 1, 1));
  const chip = (k) => `<button class="btn small" data-f="${k}" style="background:${COL[FEST[k][1]]};color:#fff;margin:2px">${t(`lab.festivals.f.${k}`)}</button>`;
  let want = null, right = 0;
  el.innerHTML = `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px" id="months">
    ${Array.from({ length: 12 }, (_, i) => `<div class="card" data-m="${i + 1}" style="padding:6px;cursor:pointer"><b>${mName(i + 1)}</b><div>${Object.keys(FEST).filter((k) => FEST[k][0].includes(i + 1)).map(chip).join('')}</div></div>`).join('')}</div>
    <div class="card" style="padding:6px;margin-top:6px"><b>${t('lab.festivals.moving')}</b><div>${Object.keys(FEST).filter((k) => !FEST[k][0].length).map(chip).join('')}</div></div>
    <p class="small">${Object.keys(COL).map((g) => `<span style="display:inline-block;width:12px;height:12px;background:${COL[g]};border-radius:3px"></span> ${t(`lab.festivals.g.${g}`)}`).join(' &nbsp; ')}</p>
    <p class="lab-say" id="say" aria-live="polite"></p>
    <div class="lab-row"><button class="btn" id="quiz">${t('lab.festivals.quiz')}</button></div><p class="lab-big" id="ask" aria-live="polite"></p>
    <p class="lab-goal" id="goal"></p>`;
  const q = (s) => el.querySelector(s);
  el.querySelectorAll('[data-f]').forEach((b) => (b.onclick = (e) => { e.stopPropagation(); q('#say').textContent = `${t(`lab.festivals.f.${b.dataset.f}`)}: ${t(`lab.festivals.i.${b.dataset.f}`)}`; }));
  const ask = () => {
    const keys = Object.keys(FEST).filter((k) => FEST[k][0].length);
    want = keys[Math.floor(Math.random() * keys.length)];
    q('#ask').textContent = t('lab.festivals.ask', { name: t(`lab.festivals.f.${want}`) });
  };
  el.querySelectorAll('[data-m]').forEach((c) => (c.onclick = () => {
    if (!want) return;
    const ok = FEST[want][0].includes(Number(c.dataset.m));
    mark(c, ok);
    q('#say').textContent = ok ? t('lab.festivals.yes') : t('lab.festivals.no');
    if (ok) { right++; goal(el, t, 'festivals', right >= 6); setTimeout(ask, 900); }
  }));
  q('#quiz').onclick = ask;
  goal(el, t, 'festivals', false);
}
