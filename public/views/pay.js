// Plans (#/pay): what each plan costs, who in the family has one and until when, pay by bank slip or with an
// access key, and the payments made so far. Everything is free until a platform admin locks a feature.
import { t, lang } from '../i18n.js';
import { html, raw, icon, toast, busy, errText, art } from '../ui.js';
import { api } from '../api.js';

const name = (p) => ({ si: p.nameSi, ta: p.nameTa })[lang] || p.nameEn;
const day = (ts) => new Date(ts * 1000).toLocaleDateString(lang === 'en' ? 'en-GB' : `${lang}-LK`, { day: 'numeric', month: 'short', year: 'numeric' });
const lkr = (n) => `Rs. ${Number(n).toLocaleString('en-LK')}`;

export default async function payView({ main }) {
  const d = await api('GET', '/api/pay');
  const now = Date.now() / 1000;
  const people = d.access.map((a) => raw(html`<option value="${a.id}">${a.name}</option>`));
  const plans = d.products.map((p) => raw(html`<option value="${p.id}">${name(p)}: ${lkr(p.priceLkr)}</option>`));
  main.innerHTML = html`<h1>${t('pay.title')}</h1>
    <p class="soft">${d.locked.length ? t('pay.leadLocked') : t('pay.leadFree')}</p>
    <div class="tiles">${d.products.map((p) => raw(html`<div class="tile">${art(({ 'student-term': 'plants/paddy', 'student-year': 'plants/coconut', 'family-year': 'animals/elephant' })[p.code] || 'sky/sun')}<b>${name(p)}</b>
      <span style="font-size:1.4em;font-weight:800">${lkr(p.priceLkr)}</span><span class="small">${t('pay.days', { n: p.days })}</span></div>`))}</div>
    <div class="sec"><h2>${t('pay.who')}</h2></div>
    <div class="card">${d.access.map((a) => raw(html`<div class="row" style="justify-content:space-between;padding:6px 0">
      <b>${a.name}</b><span class="chip ${a.government || (a.until && a.until > now) ? 'ok' : ''}">${
        a.government ? t('pay.free') : a.until && a.until > now ? t('pay.until', { d: day(a.until) }) : t('pay.none')}</span></div>`))}</div>
    <div class="sec"><h2>${t('pay.bank')}</h2></div>
    <form class="card" id="slip">
      ${d.bankDetails ? raw(html`<p style="white-space:pre-line;margin-top:0">${d.bankDetails}</p>`) : raw(html`<p class="soft" style="margin-top:0">${t('pay.bankSoon')}</p>`)}
      <label>${t('pay.plan')}<select name="productId">${plans}</select></label>
      <label>${t('pay.for')}<select name="childId">${people}</select></label>
      <label>${t('pay.slipFile')}<input type="file" name="file" accept="image/jpeg,image/png,application/pdf" required></label>
      <label>${t('pay.note')}<input name="note" maxlength="300"></label>
      <button class="btn" ${d.bankDetails ? '' : 'disabled'}>${t('pay.sendSlip')}</button>
    </form>
    <div class="sec"><h2>${t('pay.key')}</h2></div>
    <form class="card row" id="key">
      <input name="code" required maxlength="20" placeholder="XXXX-XXXX-XXXX" autocomplete="off" class="grow" aria-label="${t('pay.key')}">
      <select name="childId" aria-label="${t('pay.for')}">${people}</select>
      <button class="btn">${t('pay.useKey')}</button>
    </form>
    ${d.orders.length ? raw(html`<div class="sec"><h2>${t('pay.history')}</h2></div><div class="card">${d.orders.map((o) => raw(html`
      <div class="row" style="justify-content:space-between;padding:6px 0"><span>${day(o.createdAt)} · ${t(`pay.method.${o.method}`)}${o.amountLkr ? ` · ${lkr(o.amountLkr)}` : ''}</span>
      <span class="chip ${o.status === 'approved' ? 'ok' : o.status === 'rejected' ? 'warn' : ''}">${t(`pay.status.${o.status}`)}</span></div>
      ${o.status === 'rejected' && o.note ? raw(html`<p class="small soft" style="margin:0 0 6px">${o.note}</p>`) : ''}`))}</div>`) : ''}`;

  const slip = main.querySelector('#slip');
  slip.onsubmit = (ev) => {
    ev.preventDefault();
    busy(slip.querySelector('button'), async () => {
      await api('POST', '/api/pay/slip', new FormData(slip));
      toast(t('pay.slipSent'));
      payView({ main });
    });
  };
  const key = main.querySelector('#key');
  key.onsubmit = (ev) => {
    ev.preventDefault();
    busy(key.querySelector('button'), async () => {
      try {
        await api('POST', '/api/pay/redeem', { code: key.code.value, childId: Number(key.childId.value) });
        toast(t('pay.keyOk'));
        payView({ main });
      } catch (e) {
        toast(e?.error === 'bad_key' ? t('pay.keyBad') : errText(e));
      }
    });
  };
}
