// Calendar: months, weeks and days. Day and month names come from the browser in the chosen language.
import { goal } from './index.js';
import { mark } from './picks.js';

export default function calendar(el, { t, lang }) {
  const loc = { si: 'si-LK', ta: 'ta-LK', en: 'en-GB' }[lang] || 'en-GB';
  const year = new Date().getFullYear();
  let m = new Date().getMonth(), want = 1, right = 0;
  const monthName = (i) => new Intl.DateTimeFormat(loc, { month: 'long' }).format(new Date(year, i, 1));
  const dayName = (d, w = 'long') => new Intl.DateTimeFormat(loc, { weekday: w }).format(d);
  el.innerHTML = `<div class="lab-row"><button class="btn small ghost" id="prev" aria-label="${t('lab.calendar.prev')}">&lt;</button>
    <b id="month" style="min-width:140px;text-align:center"></b><button class="btn small ghost" id="next" aria-label="${t('lab.calendar.next')}">&gt;</button></div>
    <div id="grid" style="display:grid;grid-template-columns:repeat(7,1fr);gap:3px;max-width:420px"></div>
    <p class="lab-big" id="ask" aria-live="polite"></p><div class="lab-row" id="opts"></div>
    <p class="lab-say" id="say" aria-live="polite"></p><p class="lab-goal" id="goal"></p>`;
  const q = (s) => el.querySelector(s);
  const draw = () => {
    q('#month').textContent = `${monthName(m)} ${year}`;
    const first = new Date(year, m, 1).getDay(), days = new Date(year, m + 1, 0).getDate();
    const head = Array.from({ length: 7 }, (_, i) => `<b class="small" style="text-align:center">${dayName(new Date(2023, 0, 1 + i), 'short')}</b>`).join('');
    q('#grid').innerHTML = head + '<span></span>'.repeat(first) + Array.from({ length: days }, (_, i) => `<button class="btn ghost" data-d="${i + 1}" style="padding:6px 0;min-width:0">${i + 1}</button>`).join('');
    q('#grid').querySelectorAll('[data-d]').forEach((b) => (b.onclick = () => { q('#say').textContent = t('lab.calendar.is', { d: b.dataset.d, month: monthName(m), day: dayName(new Date(year, m, Number(b.dataset.d))) }); }));
    want = 1 + Math.floor(Math.random() * days);
    const right7 = new Date(year, m, want).getDay();
    q('#ask').textContent = t('lab.calendar.ask', { d: want, month: monthName(m) });
    q('#opts').innerHTML = Array.from({ length: 7 }, (_, i) => `<button class="btn small ghost" data-w="${i}">${dayName(new Date(2023, 0, 1 + i))}</button>`).join('');
    q('#opts').querySelectorAll('[data-w]').forEach((b) => (b.onclick = () => {
      const ok = Number(b.dataset.w) === right7;
      mark(b, ok);
      if (ok) { right++; q('#say').textContent = t('lab.calendar.yes'); goal(el, t, 'calendar', right >= 5); setTimeout(draw, 900); }
      else q('#say').textContent = t('lab.calendar.no');
    }));
  };
  q('#prev').onclick = () => { m = (m + 11) % 12; draw(); };
  q('#next').onclick = () => { m = (m + 1) % 12; draw(); };
  goal(el, t, 'calendar', false);
  draw();
}
