// More, fewer or the same: compare two groups and choose >, < or =.
import { svg, goal } from './index.js';
import { mark } from './picks.js';

export default function compare(el, { t }) {
  let a = 0, b = 0, right = 0;
  el.innerHTML = `<div class="lab-svg" id="pic"></div><div class="lab-row" style="justify-content:center">
    ${['>', '<', '='].map((s) => `<button class="btn ghost" data-s="${s}" style="font-size:28px;min-width:64px">${s}</button>`).join('')}</div>
    <p class="small soft">${t('lab.compare.tip')}</p><p class="lab-say" id="say" aria-live="polite"></p><p class="lab-goal" id="goal"></p>`;
  const pic = svg('svg', { viewBox: '0 0 320 150', role: 'img', 'aria-label': t('lab.compare.name') });
  el.querySelector('#pic').append(pic);
  const group = (n, x0, col) => Array.from({ length: n }, (_, i) => svg('circle', { cx: x0 + (i % 3) * 30, cy: 22 + Math.floor(i / 3) * 28, r: 11, fill: col }));
  const fresh = () => {
    a = 1 + Math.floor(Math.random() * 10); b = Math.random() < 0.25 ? a : 1 + Math.floor(Math.random() * 10);
    pic.replaceChildren(...group(a, 25, '#f97316'), ...group(b, 215, '#0e7c86'), svg('rect', { x: 150, y: 10, width: 20, height: 130, rx: 6, fill: 'var(--line)' }));
    [[55, a], [245, b]].forEach(([x, n]) => { const s = svg('text', { x, y: 146, 'text-anchor': 'middle', 'font-size': 16, 'font-weight': 700, fill: 'currentColor' }); s.textContent = n; pic.append(s); });
    el.querySelector('#say').textContent = '';
  };
  el.querySelectorAll('[data-s]').forEach((btn) => (btn.onclick = () => {
    const want = a > b ? '>' : a < b ? '<' : '=';
    const ok = btn.dataset.s === want;
    mark(btn, ok);
    el.querySelector('#say').textContent = ok ? t('lab.compare.yes', { a, s: want, b }) : t('lab.compare.no');
    if (ok) { right++; goal(el, t, 'compare', right >= 6); setTimeout(fresh, 1000); }
  }));
  goal(el, t, 'compare', false);
  fresh();
}
