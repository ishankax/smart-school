// Money: pay an exact price with Sri Lankan rupee coins and notes, or overpay and get change. Shapes are drawn, not photos.
import { svg } from './index.js';
import { DENOMS, makeChange } from './logic.js';

const COINS = [1, 2, 5, 10];
const NOTE_COLOR = { 20: '#f97316', 50: '#a855f7', 100: '#b45309', 500: '#0891b2', 1000: '#2563eb' };

export default function money(el, { t }) {
  let price = 0;
  const paid = [];
  const rs = (n) => t('lab.money.rs', { n });
  const shape = (d) => {
    const s = svg('svg', { viewBox: '0 0 72 44', width: 72, height: 44, 'aria-hidden': 'true' });
    const coin = COINS.includes(d);
    s.append(coin ? svg('circle', { cx: 36, cy: 22, r: 20, fill: d < 5 ? '#d1d5db' : '#fbbf24', stroke: '#6b7280', 'stroke-width': 3 })
      : svg('rect', { x: 3, y: 5, width: 66, height: 34, rx: 5, fill: NOTE_COLOR[d], stroke: '#fff', 'stroke-width': 2 }));
    const tx = svg('text', { x: 36, y: 28, 'text-anchor': 'middle', 'font-size': coin ? 17 : 18, 'font-weight': 800, fill: coin ? '#1f2937' : '#fff' });
    tx.textContent = d;
    s.append(tx);
    return s.outerHTML;
  };
  el.innerHTML = `
    <p class="lab-big" id="price"></p>
    <p class="lab-big" id="paid" aria-live="polite"></p>
    <div class="lab-row" id="tray" style="min-height:48px"></div>
    <div class="lab-row" role="group" aria-label="${t('lab.money.name')}">${[...DENOMS].reverse().map((d) =>
      `<button type="button" class="btn ghost" data-d="${d}" style="padding:4px 8px;flex-direction:column;gap:0;min-width:84px" aria-label="${t(COINS.includes(d) ? 'lab.money.coin' : 'lab.money.note', { amount: rs(d) })}">${shape(d)}<span class="small">${rs(d)}</span></button>`).join('')}</div>
    <div class="lab-row"><button class="btn accent" id="pay">${t('lab.money.pay')}</button>
      <button class="btn ghost" id="clear">${t('lab.money.clear')}</button>
      <button class="btn ghost" id="new">${t('lab.money.next')}</button></div>
    <p class="lab-say" id="say" aria-live="polite"></p>`;
  const q = (s) => el.querySelector(s);
  const total = () => paid.reduce((s, d) => s + d, 0);
  const draw = () => {
    q('#price').textContent = t('lab.money.price', { amount: rs(price) });
    q('#paid').textContent = t('lab.money.paid', { amount: rs(total()) });
    q('#tray').innerHTML = paid.map((d) => `<span aria-hidden="true">${shape(d)}</span>`).join('');
  };
  const fresh = () => {
    price = Math.random() < 0.5 ? 5 * (1 + Math.floor(Math.random() * 40)) : 1 + Math.floor(Math.random() * 99);
    paid.length = 0; q('#say').textContent = ''; draw();
  };
  el.querySelectorAll('[data-d]').forEach((b) => (b.onclick = () => { paid.push(Number(b.dataset.d)); q('#say').textContent = ''; draw(); }));
  q('#clear').onclick = () => { paid.length = 0; q('#say').textContent = ''; draw(); };
  q('#new').onclick = fresh;
  q('#pay').onclick = () => {
    const diff = total() - price;
    q('#say').textContent = diff < 0 ? t('lab.money.less', { amount: rs(-diff) }) : diff === 0 ? t('lab.money.exact')
      : t('lab.money.change', { amount: rs(diff), list: makeChange(diff).map(([d, n]) => `${n} × ${rs(d)}`).join(', ') });
  };
  fresh();
}
