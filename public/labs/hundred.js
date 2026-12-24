// Hundred square: find numbers, and colour counting in 2s, 5s and 10s or odd and even numbers.
import { goal } from './index.js';
import { mark } from './picks.js';

export default function hundred(el, { t }) {
  let want = 0, right = 0, mode = 'find';
  el.innerHTML = `<div class="lab-row">${['find', 'skip2', 'skip5', 'skip10', 'odd'].map((m) => `<button class="btn small ghost" data-m="${m}">${t(`lab.hundred.${m}`)}</button>`).join('')}</div>
    <p class="lab-big" id="ask" aria-live="polite"></p>
    <div id="grid" style="display:grid;grid-template-columns:repeat(10,1fr);gap:3px;max-width:460px;margin:auto"></div>
    <p class="lab-say" id="say" aria-live="polite"></p><p class="lab-goal" id="goal"></p>`;
  const q = (s) => el.querySelector(s);
  q('#grid').innerHTML = Array.from({ length: 100 }, (_, i) => `<button class="btn ghost" data-n="${i + 1}" style="padding:6px 0;min-width:0;font-size:14px">${i + 1}</button>`).join('');
  const cells = [...el.querySelectorAll('[data-n]')];
  const paint = (f) => cells.forEach((c) => { const n = Number(c.dataset.n); c.style.background = f(n) ? 'var(--accent)' : ''; c.style.color = f(n) ? '#000' : ''; });
  const ask = () => { want = 1 + Math.floor(Math.random() * 100); q('#ask').textContent = t('lab.hundred.tap', { n: want }); };
  const set = (m) => {
    mode = m; q('#say').textContent = '';
    el.querySelectorAll('[data-m]').forEach((b) => b.classList.toggle('on', b.dataset.m === m));
    if (m === 'find') { paint(() => false); ask(); return; }
    const k = { skip2: 2, skip5: 5, skip10: 10 }[m];
    paint(k ? (n) => n % k === 0 : (n) => n % 2 === 1);
    q('#ask').textContent = t(k ? 'lab.hundred.skipSay' : 'lab.hundred.oddSay', { k });
  };
  cells.forEach((c) => (c.onclick = () => {
    if (mode !== 'find') return;
    const ok = Number(c.dataset.n) === want;
    mark(c, ok);
    q('#say').textContent = ok ? t('lab.hundred.yes') : t('lab.hundred.no', { n: c.dataset.n });
    if (ok) { right++; goal(el, t, 'hundred', right >= 5); setTimeout(ask, 700); }
  }));
  el.querySelectorAll('[data-m]').forEach((b) => (b.onclick = () => set(b.dataset.m)));
  goal(el, t, 'hundred', false);
  set('find');
}
