// Drawing a class quiz question: shared by the board (#/smartboard) and the pupils' devices (#/join).
import { html, raw, PICS } from '../ui.js';
import { picOf } from '../activities/logic.js';

/** One option or question label: plain text, a picture ('pic:<key>') with its name, or '@true' / '@false'. */
export function label(s, { pics, lang, t }, big = false) {
  if (s === '@true' || s === '@false') return html`<span>${t(s === '@true' ? 'activity.true' : 'activity.false')}</span>`;
  const p = String(s).startsWith('pic:') ? picOf(s, pics) : null;
  if (!p) return html`<span>${String(s).replace(/^pic:/, '')}</span>`;
  return html`<img class="${big ? 'act-pic big' : 'act-pic'}" src="${PICS}${p.img.slice(5)}" alt="" width="${p.w}" height="${p.h}"><span>${p[lang] || p.en}</span>`;
}

/** The question text, its picture, and for a counting question the things to count. */
export function questionHtml(q, o) {
  const p = q.pic ? picOf(q.pic, o.pics) : null;
  const one = p ? html`<img class="act-pic" src="${PICS}${p.img.slice(5)}" alt="" width="${p.w}" height="${p.h}">` : '<span class="act-dot"></span>';
  return html`<p class="sb-q">${q.q}</p>
    ${q.count ? raw(`<div class="act-count">${one.repeat(q.count)}</div>`) : p ? raw(label(`pic:${p.k}`, o, true)) : ''}`;
}
