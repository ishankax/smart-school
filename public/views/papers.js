// Past papers as exams (#/papers): filter by grade, subject and kind, search inside papers (OCR text), see my
// results and weak subjects; #/papers/sit/<docId> sits a paper with a timer, then shows the answers or marking
// scheme and saves the mark (it also counts on the weekly scoreboard). #/papers/for/<grade>/<subject> opens
// the list already filtered (used from the curriculum pages).
import { t, lang } from '../i18n.js';
import { html, raw, icon, art, subjectPhoto, toast, busy } from '../ui.js';
import { api } from '../api.js';

const KINDS = ['term', 'scholarship', 'model', 'national'];
const filters = { grade: '', subject: '', kind: '', q: '' };
const subjectName = (s) => t(`subject.${s}`);
const photo = (s) => subjectPhoto(s === 'scholarship' ? 'mathematics' : s === 'second-language' ? 'mother-tongue' : s);

export default async function papersView(ctx) {
  const { main, args, state } = ctx;
  if (args[0] === 'sit' && args[1]) return sit(ctx, args[1]);
  if (args[0] === 'for') { filters.grade = args[1] || ''; filters.subject = args[2] || ''; filters.kind = ''; filters.q = ''; }
  else if (!filters.grade && state.me.user.grade) filters.grade = String(state.me.user.grade);
  const qs = new URLSearchParams(Object.entries(filters).filter(([, v]) => v)).toString();
  const [d, mine] = await Promise.all([api('GET', `/api/papers?${qs}`), api('GET', '/api/papers/mine').catch(() => ({ recent: [], subjects: [] }))]);
  const inGrade = d.facets.filter((f) => !filters.grade || String(f.grade) === filters.grade);
  const subjects = [...new Set(inGrade.map((f) => f.subject))];
  const total = (k) => d.facets.filter(k).reduce((a, f) => a + f.c, 0);
  const chip = (key, val, label, count) => raw(html`<button type="button" class="chip ${filters[key] === val ? 'ok' : ''}" data-f="${key}" data-v="${val}"
    aria-pressed="${filters[key] === val}">${label}${count != null ? raw(html` <span class="soft">${count}</span>`) : ''}</button>`);
  main.innerHTML = html`<h1>${t('papers.title')}</h1>
    <form class="row" id="search" role="search" style="margin-bottom:8px">
      <input name="q" value="${filters.q}" placeholder="${t('papers.searchHint')}" aria-label="${t('papers.search')}" class="grow" style="flex:1">
      <button class="btn">${icon.search}${t('papers.search')}</button></form>
    <div class="row filters-row">${chip('grade', '', t('papers.allGrades'))}${[...new Set(d.facets.map((f) => f.grade))].sort((a, b) => a - b).map((g) =>
      chip('grade', String(g), t('grade.n', { n: g }), total((f) => f.grade === g)))}</div>
    <div class="row filters-row">${chip('kind', '', t('papers.allKinds'))}${KINDS.map((k) => chip('kind', k, t(`papers.kind.${k}`), total((f) => f.kind === k && (!filters.grade || String(f.grade) === filters.grade)))).filter((x, i) => total((f) => f.kind === KINDS[i]) > 0)}</div>
    <div class="row filters-row">${chip('subject', '', t('papers.allSubjects'))}${subjects.map((s) => chip('subject', s, subjectName(s), total((f) => f.subject === s && (!filters.grade || String(f.grade) === filters.grade))))}</div>
    ${mine.subjects.length ? raw(html`<div class="sec"><h2>${t('papers.myResults')}</h2></div><div class="stat-row">${mine.subjects.map((s) => raw(html`
      <div class="stat ${s.avg < 50 ? 'weak' : ''}"><b>${Math.round(s.avg)}%</b><span>${subjectName(s.subject)} · ${t('papers.count', { n: s.n })}</span></div>`))}</div>`) : ''}
    <div class="sec"><h2>${t('papers.found', { n: d.papers.length })}</h2></div>
    ${d.papers.length ? raw(html`<div class="paper-grid">${d.papers.map((p) => raw(html`<a class="card paper" href="#/papers/sit/${encodeURIComponent(p.id)}">
        ${art(photo(p.subject))}<div class="paper-body"><b>${p.title}</b>
        <div class="row small" style="gap:4px;margin-top:6px"><span class="chip">${t('grade.n', { n: p.grade })}</span><span class="chip">${subjectName(p.subject)}</span>
          ${p.year ? raw(html`<span class="chip">${p.year}</span>`) : ''}<span class="chip">${t(`papers.kind.${p.kind}`)}</span>
          ${p.withAnswers || p.schemeId ? raw(html`<span class="chip ok">${icon.ok}${t('papers.answers')}</span>`) : ''}
          ${p.tries ? raw(html`<span class="chip warn">${t('papers.best', { n: p.best ?? '-' })}</span>`) : ''}</div></div></a>`))}</div>`)
      : raw(html`<div class="card empty"><p>${t('papers.none')}</p></div>`)}`;
  main.querySelectorAll('[data-f]').forEach((b) => (b.onclick = () => {
    filters[b.dataset.f] = b.dataset.v;
    if (b.dataset.f === 'grade') filters.subject = '';
    papersView({ ...ctx, args: [] });
  }));
  main.querySelector('#search').onsubmit = (e) => { e.preventDefault(); filters.q = e.target.q.value.trim(); papersView({ ...ctx, args: [] }); };
}

// Sit a paper: a start card with a time choice, then every page with a sticky timer bar, then check and mark.
async function sit(ctx, id) {
  const { main } = ctx;
  const doc = await api('GET', `/api/library/${encodeURIComponent(id)}`);
  const d = doc.document || doc;
  let started = 0, limit = 0, tick = null;
  main.innerHTML = html`<h1>${d.title}</h1>
    <div class="card"><p>${t('papers.pages', { n: d.pages })}</p><p class="soft small">${t('papers.howTo')}</p>
      <div class="row">${[30, 45, 60, 90].map((m) => raw(html`<button type="button" class="btn ghost" data-m="${m}">${t('tools.min', { n: m })}</button>`))}
        <button type="button" class="btn ghost" data-m="0">${t('papers.noTimer')}</button></div>
      <p class="small" style="margin-top:10px"><a href="#/doc/${encodeURIComponent(id)}/1">${t('papers.justRead')}</a></p></div>`;
  main.querySelectorAll('[data-m]').forEach((b) => (b.onclick = () => { limit = Number(b.dataset.m) * 60; start(); }));

  const start = async () => {
    started = Date.now();
    main.innerHTML = html`<div class="exam-bar"><b class="grow">${d.title}</b><span id="clock" class="chip">0:00</span>
        <button type="button" class="btn small" id="finish">${icon.ok}${t('papers.finish')}</button></div>
      <div id="pages" class="exam-pages">${Array.from({ length: d.pages }, (_, i) => raw(html`<figure class="card exam-page" data-n="${i + 1}"><figcaption class="small soft">${t('papers.page', { n: i + 1 })}</figcaption><div class="loading"></div></figure>`))}</div>`;
    const clock = main.querySelector('#clock');
    tick = setInterval(() => {
      if (!clock.isConnected) return clearInterval(tick);
      const gone = Math.floor((Date.now() - started) / 1000), show = limit ? Math.max(0, limit - gone) : gone;
      clock.textContent = `${Math.floor(show / 60)}:${String(show % 60).padStart(2, '0')}`;
      clock.classList.toggle('warn', !!limit && show < 300);
      if (limit && show === 0) { clearInterval(tick); toast(t('papers.timeUp')); finish(); }
    }, 1000);
    main.querySelector('#finish').onclick = finish;
    // Pages load as they scroll into view.
    const io = new IntersectionObserver((es) => es.forEach(async (e) => {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      const p = await api('GET', `/api/library/${encodeURIComponent(id)}/pages/${e.target.dataset.n}`).catch(() => null);
      e.target.querySelector('.loading').outerHTML = p?.image ? html`<img src="${p.image}" alt="${t('papers.page', { n: e.target.dataset.n })}" loading="lazy">`
        : html`<p class="page-text">${p?.text || ''}</p>`;
    }), { rootMargin: '600px' });
    main.querySelectorAll('.exam-page').forEach((f) => io.observe(f));
  };

  const finish = async () => {
    clearInterval(tick);
    const seconds = Math.round((Date.now() - started) / 1000);
    const list = await api('GET', `/api/papers?id=${encodeURIComponent(id)}`).catch(() => ({ papers: [] }));
    const meta = list.papers.find((p) => p.id === id) || {};
    main.innerHTML = html`<div class="card game-end"><h1>${t('papers.done')}</h1>
      <p class="soft">${t('papers.took', { m: Math.floor(seconds / 60), s: seconds % 60 })}</p>
      ${meta.schemeId ? raw(html`<a class="btn" href="#/doc/${encodeURIComponent(meta.schemeId)}/1" target="_blank">${icon.book}${t('papers.openScheme')}</a>`)
        : meta.withAnswers ? raw(html`<p>${t('papers.answersInside')}</p><a class="btn" href="#/doc/${encodeURIComponent(id)}/${d.pages}" target="_blank">${icon.book}${t('papers.openAnswers')}</a>`)
        : raw(html`<p class="soft">${t('papers.noAnswers')}</p>`)}
      <form id="mark" class="row" style="justify-content:center;margin-top:14px"><label style="margin:0">${t('papers.myMark')}
        <input name="mark" type="number" min="0" max="100" inputmode="numeric" style="width:110px;display:inline-block;margin-left:8px"></label>
        <button class="btn">${t('papers.save')}</button></form>
      <p class="small soft">${t('papers.markHint')}</p></div>`;
    const f = main.querySelector('#mark');
    f.onsubmit = (e) => {
      e.preventDefault();
      const v = f.mark.value === '' ? null : Math.max(0, Math.min(100, Number(f.mark.value)));
      busy(f.querySelector('button'), async () => {
        await api('POST', `/api/papers/${encodeURIComponent(id)}/attempt`, { seconds, mark: v });
        toast(t('papers.saved'));
        location.hash = '#/papers';
      });
    };
  };
}
