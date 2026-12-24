// Printable worksheet (#/sheet/<unitId>[/<lang>]): the lesson's activity questions on paper, for classes without
// devices. Pupils write on it; the answer key prints on its own page only when the teacher ticks it.
import { api } from '../api.js';
import { t } from '../i18n.js';
import { html, raw, icon, PICS } from '../ui.js';
import { loadPics } from '../activities/index.js';
import { parseTasks, picOf } from '../activities/logic.js';
import { sheetItems } from '../smartboard/logic.js';

export default async function sheet({ main, args }) {
  const unitId = args[0];
  const d = await api('GET', `/api/units/${encodeURIComponent(unitId)}/lessons`);
  const langs = ['si', 'en', 'ta'].filter((l) => d.lessons.some((x) => x.kind === 'activity' && x.lang === l));
  const tl = langs.includes(args[1]) ? args[1] : langs.includes(d.unit.lang) ? d.unit.lang : langs[0];
  const pics = await loadPics();
  const items = sheetItems(parseTasks(d.lessons.find((x) => x.kind === 'activity' && x.lang === tl)?.body));
  const L = (k) => String.fromCharCode(65 + k);
  const pic = (s, big = false) => {
    const p = picOf(s, pics);
    return p ? html`<img class="${big ? 'sh-pic big' : 'sh-pic'}" src="${PICS}${p.img.slice(5)}" alt="" width="${p.w}" height="${p.h}">` : '';
  };
  const lab = (s) => (String(s).startsWith('pic:') && picOf(s, pics) ? html`${raw(pic(s))}<span>${picOf(s, pics)[tl] || picOf(s, pics).en}</span>`
    : html`<span>${String(s).replace(/^pic:/, '')}</span>`);
  const body = (x) => {
    if (x.kind === 'choose') return html`<ol class="sh-opts">${x.opts.map((o, k) => raw(html`<li><span class="sh-box"></span><b>${L(k)}.</b> ${raw(lab(o))}</li>`))}</ol>`;
    if (x.kind === 'tf') return html`<p class="sh-tf"><span class="sh-box"></span>${t('activity.true')} <span class="sh-box"></span>${t('activity.false')}</p>`;
    if (x.kind === 'count') return html`<div class="sh-count">${raw((x.pic ? pic(x.pic) : '<span class="act-dot"></span>').repeat(x.n))}</div>
      <p>${t('sheet.answer')} <span class="sh-line"></span></p>`;
    if (x.kind === 'order') return html`<ul class="sh-list">${x.steps.map((s) => raw(html`<li><span class="sh-box num"></span>${raw(lab(s))}</li>`))}</ul>`;
    if (x.kind === 'match') return html`<div class="sh-match"><ol>${x.left.map((s, k) => raw(html`<li><b>${k + 1}.</b> ${raw(lab(s))} <span class="sh-dot">●</span></li>`))}</ol>
      <ol>${x.right.map((s, k) => raw(html`<li><span class="sh-dot">●</span> <b>${L(k)}.</b> ${raw(lab(s))}</li>`))}</ol></div>`;
    if (x.kind === 'sort') return html`<p class="sh-groups">${x.groups.map((g) => raw(html`<span>${g}</span>`))}</p>
      <ol class="sh-list">${x.items.map((s, k) => raw(html`<li><b>${k + 1}.</b> ${raw(lab(s))} <span class="sh-line short"></span></li>`))}</ol>`;
    return '';
  };
  const draw = (withKey) => {
    main.innerHTML = html`<div class="sheet-tools row no-print">
        <a class="btn ghost" href="#/lesson/${encodeURIComponent(unitId)}">${icon.left}${t('sb.backLesson')}</a>
        ${langs.length > 1 ? raw(html`<select id="lg" aria-label="${t('lib.lang')}">${langs.map((l) => raw(html`<option value="${l}" ${raw(l === tl ? 'selected' : '')}>${t(`lang.${l}`)}</option>`))}</select>`) : ''}
        <label><input type="checkbox" id="key" ${withKey ? 'checked' : ''}> ${t('sheet.withKey')}</label>
        <button type="button" class="btn" id="print" ${items.length ? '' : 'disabled'}>${icon.print}${t('sheet.print')}</button></div>
      <article class="sheet" lang="${tl}">
        <header><p class="sh-fields"><span>${t('sheet.name')} <span class="sh-line"></span></span><span>${t('sheet.date')} <span class="sh-line short"></span></span></p>
          <h1>${t('lib.grade')} ${d.unit.grade} · ${d.unit.ord}. ${d.unit.title}</h1></header>
        ${items.length ? raw(html`<ol class="sh-qs">${items.map((x) => raw(html`<li><p class="sh-q">${x.q}</p>
          ${x.pic && x.kind !== 'count' ? raw(pic(x.pic, true)) : ''}${raw(body(x))}</li>`))}</ol>`) : raw(html`<p class="card empty">${t('sheet.none')}</p>`)}
        ${withKey && items.length ? raw(html`<section class="sh-key"><h2>${t('sheet.key')}</h2><ol>${items.map((x) => raw(html`<li>${
          typeof x.key === 'boolean' ? t(x.key ? 'activity.true' : 'activity.false') : x.key}</li>`))}</ol></section>`) : ''}
        <footer class="small soft">eschool.edu.lk</footer></article>`;
    main.querySelector('#key').onchange = (e) => draw(e.target.checked);
    main.querySelector('#print').onclick = () => print();
    main.querySelector('#lg')?.addEventListener('change', (e) => (location.hash = `#/sheet/${encodeURIComponent(unitId)}/${e.target.value}`));
  };
  draw(false);
}
