// Page reader: lazy page image with the next one prefetched, swipe or arrow keys, a text tab,
// and a friendly card when a page has no image yet.
import { api } from '../api.js';
import { t } from '../i18n.js';
import { html, raw, icon } from '../ui.js';

export default async function reader({ main, args, go, state }) {
  const [id, nStr] = args;
  let doc;
  try {
    doc = await api('GET', `/api/library/${encodeURIComponent(id)}`);
  } catch (e) {
    main.innerHTML = html`<div class="card empty"><p>${t('reader.missing')}</p><a class="btn" href="#/library">${t('nav.library')}</a></div>`;
    return;
  }
  const src = doc.document.sourceUrl;
  if (!doc.pages.length && src) {
    // Linked-only books (Grades 6-11): no page images here, the official PDF opens on the publisher's site.
    main.innerHTML = html`<div class="row"><a class="icon-btn" href="#/library" aria-label="${t('nav.library')}">${icon.left}</a>
      <h1 class="grow" style="font-size:18px">${doc.document.title}</h1></div>
      <div class="card empty"><p>${t('reader.linkOnly')}</p><a class="btn" href="${src}" target="_blank" rel="noopener">${t('reader.openPdf')}</a></div>`;
    return;
  }
  const total = doc.pages.length || doc.document.pages || 1;
  let n = Math.min(Math.max(1, Number(nStr) || 1), total);
  let tab = sessionStorage.getItem('readerTab') || 'page';
  const cache = new Map();
  const page = (k) => {
    if (!cache.has(k)) cache.set(k, api('GET', `/api/library/${encodeURIComponent(id)}/pages/${k}`).catch(() => null));
    return cache.get(k);
  };

  main.innerHTML = html`<div class="reader">
    <div class="row"><a class="icon-btn" href="#/library" aria-label="${t('nav.library')}">${icon.left}</a>
      <h1 class="grow" style="font-size:18px">${doc.document.title}</h1></div>
    <div class="row" style="justify-content:space-between">
      <div class="seg" role="tablist">
        <button role="tab" data-tab="page">${t('reader.page')}</button><button role="tab" data-tab="text">${t('reader.text')}</button></div>
      <span class="small soft" id="pos"></span></div>
    <div class="page-wrap" id="view"></div>
    <div class="pager"><button class="btn ghost" id="prev">${icon.left}${t('reader.prev')}</button>
      <input id="jump" type="number" min="1" max="${total}" style="width:90px;text-align:center" aria-label="${t('reader.goTo')}">
      <button class="btn ghost" id="next">${t('reader.next')}${icon.right}</button></div></div>`;
  const view = main.querySelector('#view');

  async function show() {
    main.querySelector('#pos').textContent = t('reader.of', { n, total });
    main.querySelector('#jump').value = n;
    main.querySelector('#prev').disabled = n <= 1;
    main.querySelector('#next').disabled = n >= total;
    main.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-selected', b.dataset.tab === tab));
    history.replaceState(null, '', `#/doc/${encodeURIComponent(id)}/${n}`);
    view.innerHTML = html`<p class="placeholder">${t('act.loading')}</p>`;
    const want = n;
    // Students' reading counts toward lessons once a page stays open for 2 seconds.
    if (state.me.user.secret_kind === 'pin') setTimeout(() => {
      if (location.hash === `#/doc/${encodeURIComponent(id)}/${want}`) api('POST', '/api/progress', { docId: id, page: want }).catch(() => {});
    }, 2000);
    const p = await page(n);
    if (want !== n) return;
    if (!p) view.innerHTML = html`<div class="placeholder"><p style="margin:0;color:var(--primary)">${icon.book}</p><p>${t('reader.noPage')}</p></div>`;
    else if (tab === 'text' || !p.image) {
      view.innerHTML = html`<div style="padding:18px;width:100%">${p.image ? '' : raw(html`<p class="chip warn">${t('reader.noImage')}</p>`)}
        <div class="page-text" lang="${doc.document.lang}">${p.text || t('reader.noText')}</div></div>`;
    } else {
      view.innerHTML = html`<img src="${p.image}" alt="${t('reader.pageAlt', { n })}" loading="lazy" decoding="async">`;
      view.querySelector('img').onerror = () => { p.image = null; show(); }; // only this page falls back to text
    }
    if (dir) { view.firstElementChild?.classList.add(dir > 0 ? 'turn-next' : 'turn-prev'); dir = 0; }
    if (n < total) page(n + 1).then((q) => { if (q?.image) new Image().src = q.image; });
  }
  let dir = 0; // which way the last move went, for the page-turn slide
  const move = (d) => { const k = Math.min(Math.max(1, n + d), total); if (k !== n) { dir = k > n ? 1 : -1; n = k; show(); } };
  main.querySelector('#prev').onclick = () => move(-1);
  main.querySelector('#next').onclick = () => move(1);
  main.querySelector('#jump').onchange = (ev) => move((Number(ev.target.value) || n) - n);
  main.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => { tab = b.dataset.tab; sessionStorage.setItem('readerTab', tab); show(); }));
  const onKey = (ev) => {
    if (!document.body.contains(view)) return document.removeEventListener('keydown', onKey);
    if (ev.target.matches('input,select,textarea')) return;
    if (ev.key === 'ArrowLeft') move(-1);
    if (ev.key === 'ArrowRight') move(1);
  };
  document.addEventListener('keydown', onKey);
  let x0 = null;
  view.addEventListener('touchstart', (ev) => (x0 = ev.touches[0].clientX), { passive: true });
  view.addEventListener('touchend', (ev) => {
    if (x0 === null) return;
    const dx = ev.changedTouches[0].clientX - x0;
    x0 = null;
    if (Math.abs(dx) > 50) move(dx < 0 ? 1 : -1);
  });
  show();
}
