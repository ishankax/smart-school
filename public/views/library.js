// Library: filter by grade, kind and language, or search inside page text.
import { api } from '../api.js';
import { t, lang } from '../i18n.js';
import { html, raw, icon, esc } from '../ui.js';

const KINDS = ['textbook', 'guide', 'syllabus', 'reform', 'circular', 'notice', 'past_paper', 'model_paper'];
const saved = () => JSON.parse(sessionStorage.getItem('libf') || 'null');

export default async function library({ main, state }) {
  const u = state.me.user;
  const dflt = { grade: u.secret_kind === 'pin' ? String(u.grade) : '', kind: '', lang: u.lang || lang, q: '' };
  const f = saved() || dflt;
  // Phones fold the filters away so the books show first; they open when one is set.
  const wide = matchMedia('(min-width:700px)').matches;
  const opt = (v, label, cur) => raw(html`<option value="${v}" ${raw(String(cur) === String(v) ? 'selected' : '')}>${label}</option>`);
  main.innerHTML = html`<h1 style="margin:8px 0 14px">${t('nav.library')}</h1>
    <form class="card" id="f" role="search">
      <div class="field"><label for="q">${t('lib.search')}</label>
        <div class="row" style="flex-wrap:nowrap"><input id="q" name="q" type="search" value="${f.q}" placeholder="${t('lib.searchHint')}">
        <button class="btn" aria-label="${t('lib.search')}">${icon.search}</button></div></div>
      <details class="filters" ${raw(wide || f.kind || (f.grade && f.grade !== dflt.grade) ? 'open' : '')}><summary>${t('lib.filters')}</summary>
      <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(130px,1fr))">
        <div><label for="g">${t('lib.grade')}</label><select id="g" name="grade">${opt('', t('lib.all'), f.grade)}
          ${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].map((g) => opt(g, t('grade.n', { n: g }), f.grade))}${opt(0, t('lib.allGrades'), f.grade)}</select></div>
        <div><label for="k">${t('lib.kind')}</label><select id="k" name="kind">${opt('', t('lib.all'), f.kind)}
          ${KINDS.map((k) => opt(k, t(`kind.${k}`), f.kind))}</select></div>
        <div><label for="l">${t('lib.lang')}</label><select id="l" name="lang">${opt('', t('lib.all'), f.lang)}
          ${['si', 'en', 'ta'].map((l) => opt(l, t(`lang.${l}`), f.lang))}</select></div></div></details>
      ${f.subject ? raw(html`<p class="row" style="margin:8px 0 0"><input type="hidden" name="subject" value="${f.subject}"><span class="chip">${t(`subject.${f.subject}`)}</span>
        <button type="button" class="btn small ghost" id="clrs" aria-label="${t('lib.allSubjects')}">${t('lib.allSubjects')}</button></p>`) : ''}</form>
    <div id="out" aria-live="polite"></div>`;
  const form = main.querySelector('#f');
  const out = main.querySelector('#out');

  async function load() {
    const d = Object.fromEntries(new FormData(form).entries());
    sessionStorage.setItem('libf', JSON.stringify(d));
    const qs = new URLSearchParams(Object.entries(d).filter(([, v]) => v !== ''));
    out.innerHTML = html`<p class="empty">${t('act.loading')}</p>`;
    const r = await api('GET', `/api/library?${qs}`).catch(() => null);
    if (!r) return (out.innerHTML = html`<p class="empty">${t('err.generic')}</p>`);
    if (r.hits) {
      out.innerHTML = r.hits.length ? html`<p class="soft">${t('lib.hits', { n: r.hits.length })}</p><div class="card list">${r.hits.map((h) => raw(html`
        <a href="#/doc/${h.id}/${h.n}" style="text-decoration:none;color:inherit"><div class="grow"><b>${h.title}</b>
        <div class="small soft">${t('lib.pageN', { n: h.n })} · ${t(`kind.${h.kind}`)}</div>
        <div class="small">${raw(mark(h.snippet, d.q))}</div></div>${icon.right}</a>`))}</div>`
        : html`<p class="card empty">${t('lib.noHits')}</p>`;
      return;
    }
    out.innerHTML = r.documents.length ? html`<p class="soft">${t('lib.count', { n: r.documents.length })}</p><div class="grid">${r.documents.map((doc) => raw(html`
      <a class="card" href="#/doc/${doc.id}/1" style="text-decoration:none;color:inherit;display:block">
        <span class="chip">${t(`kind.${doc.kind}`)}</span>
        <h3 style="margin:8px 0 4px">${doc.title}</h3>
        <p class="small soft" style="margin:0">${doc.grade ? t('grade.n', { n: doc.grade }) : t('lib.allGrades')} · ${t(`lang.${doc.lang}`)} · ${doc.pages || !doc.sourceUrl ? t('lib.pages', { n: doc.pages }) : t('reader.openPdf')}</p></a>`))}</div>`
      : html`<p class="card empty">${t('lib.none')}</p>`;
  }
  // Snippets are plain text: escape, then highlight the search words.
  function mark(text, q) {
    const words = String(q).trim().split(/\s+/).filter((w) => w.length > 1).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const safe = esc(text);
    return words.length ? safe.replace(new RegExp(`(${words.map(esc).join('|')})`, 'gi'), '<mark>$1</mark>') : safe;
  }
  form.onsubmit = (ev) => { ev.preventDefault(); load(); };
  main.querySelector('#clrs')?.addEventListener('click', (e) => { e.target.closest('p').remove(); load(); });
  form.querySelectorAll('select').forEach((s) => (s.onchange = load));
  load();
}
