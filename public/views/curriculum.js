// Curriculum: pick a grade and subject; units in term columns open their textbook pages. Admins can fix a unit.
import { api } from '../api.js';
import { t, lang } from '../i18n.js';
import { html, raw, openSheet, closeSheet, busy, toast, subjectIcon, bySubject, icon } from '../ui.js';
import { labsForUnit, labName } from '../labs/index.js';
import { STRANDS } from '../explore/strands.js';

export default async function curriculum(ctx) {
  const { main, args, state, isAdmin } = ctx;
  const u = state.me.user;
  const grade = Number(args[0]) || Number(u.grade) || 1;
  const want = args[1];
  // Lessons follow the account's learning language, not the screen language; adults can pick another.
  const tl = (u.secret_kind === 'pin' ? null : sessionStorage.getItem('curLang')) || u.lang || lang;
  const tree = await api('GET', `/api/curriculum?grade=${grade}&lang=${tl}`);
  tree.syllabi.sort(bySubject);
  const sy = tree.syllabi.find((y) => y.id === want) || tree.syllabi.find((y) => y.subject === 'mathematics') || tree.syllabi[0];
  const admin = isAdmin();

  // Students see only their own grade; children also skip the syllabus year and page numbers.
  const student = u.secret_kind === 'pin', kid = ctx.isChild();
  main.innerHTML = html`<h1 style="margin:8px 0 12px">${t('cur.title')}</h1>
    ${student ? '' : raw(html`<div class="row" style="margin-bottom:10px">
      <div class="seg" role="group" aria-label="${t('lib.grade')}">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].map((g) =>
        raw(html`<a class="btn small ${g === grade ? '' : 'ghost'}" href="#/curriculum/${g}" aria-current="${g === grade}">${g}</a>`))}</div>
      <select id="cl" style="width:auto" aria-label="${t('lib.lang')}">${['si', 'en', 'ta'].map((l) =>
        raw(html`<option value="${l}" ${raw(l === tl ? 'selected' : '')}>${t(`lang.${l}`)}</option>`))}</select></div>`)}
    ${kid ? '' : raw(html`<p class="small soft">${t('cur.framework', { f: tree.framework })}${tree.requested && tree.requested !== tree.framework ? ` ${t('cur.fallback', { f: tree.requested })}` : ''}</p>`)}
    <div class="row" style="margin:10px 0 16px">${tree.syllabi.map((y) => raw(html`<a class="chip" href="#/curriculum/${grade}/${y.id}"
      style="min-height:40px;text-decoration:none;${y === sy ? 'background:var(--primary);color:var(--on-primary)' : ''}">${subjectIcon(y.subject)}${t(`subject.${y.subject}`)}</a>`))}</div>
    ${sy && grade >= 6 && grade <= 11 ? raw(html`<p><a class="btn small ghost" id="tbk" href="#/library">${icon.book}${t('cur.textbooks')}</a></p>`) : ''}
    ${sy && STRANDS[sy.subject] ? raw(html`<p><a class="btn small ghost" href="#/tree/${sy.subject}">${icon.leaf}${t('tree.fromLessons')}</a></p>`) : ''}
    <div id="units"></div>`;
  main.querySelector('#cl')?.addEventListener('change', (ev) => { sessionStorage.setItem('curLang', ev.target.value); ctx.render(); });
  main.querySelector('#tbk')?.addEventListener('click', () => {
    sessionStorage.setItem('libf', JSON.stringify({ grade: String(grade), kind: 'textbook', lang: sy.lang, q: '', subject: sy.subject }));
  });
  const box = main.querySelector('#units');
  if (!sy) return (box.innerHTML = html`<div class="card empty">${t('cur.none')}</div>`);

  const terms = [...new Set(sy.units.map((x) => x.term))].sort();
  box.innerHTML = html`<div class="terms">${terms.map((term) => raw(html`<section class="card"><h2 style="margin-bottom:10px">${term ? t('cur.term', { n: term }) : t('cur.anyTerm')}</h2>
    ${sy.units.filter((x) => x.term === term).map((x) => raw(unitCard(x, sy)))}</section>`))}</div>`;
  if (admin) box.querySelectorAll('[data-edit]').forEach((b) => (b.onclick = (ev) => {
    ev.preventDefault(); editUnit(sy.units.find((x) => x.id === b.dataset.edit), sy, ctx);
  }));

  function unitCard(x) {
    const pages = x.docId ? t('cur.pages', { a: x.fromPage, b: x.toPage }) : t('cur.noPages');
    const inner = html`<span class="n">${x.ord}</span><b>${x.title}</b>
      ${x.titleEn && tl !== 'en' && lang !== tl ? raw(html`<div class="small soft">${x.titleEn}</div>`) : ''}
      ${kid ? '' : raw(html`<div class="small soft">${pages}${x.periods ? ` · ${t('cur.periods', { n: x.periods })}` : ''}</div>`)}
      ${admin ? raw(html`<div class="row" style="margin-top:6px"><span class="chip ${x.review === 'approved' ? 'ok' : 'warn'}">${t(`review.${x.review}`)}</span>
        <button class="btn small ghost" data-edit="${x.id}">${t('act.edit')}</button></div>`) : ''}`;
    const more = labsForUnit(x.id).map((lab) => html`<a class="btn small accent unit-lab" href="#/lab/${lab.id}">${t('lab.try', { name: labName(t, lab) })}</a>`).join('');
    // The lesson (AI notes built on the textbook, video) comes first; the textbook pages stay one tap away.
    const pg = x.docId ? html`<a class="btn small ghost unit-lab" href="#/doc/${x.docId}/${x.fromPage}">${icon.book}${t('lesson.textbook')}</a>` : '';
    return html`<a class="unit" href="#/lesson/${encodeURIComponent(x.id)}">${raw(inner)}</a>` + pg + more;
  }
}

function editUnit(x, sy, ctx) {
  const p = openSheet(html`<h2>${t('cur.editUnit')}</h2>
    <form id="f" style="margin-top:12px">
      <div class="field"><label for="ut">${t('cur.unitTitle')}</label><input id="ut" value="${x.title}" maxlength="200" required></div>
      <div class="field"><label for="ue">${t('cur.unitTitleEn')}</label><input id="ue" value="${x.titleEn || ''}" maxlength="200"></div>
      <div class="grid" style="grid-template-columns:repeat(3,1fr)">
        <div class="field"><label for="um">${t('cur.termLabel')}</label><input id="um" type="number" min="0" max="3" value="${x.term}"></div>
        <div class="field"><label for="uo">${t('cur.order')}</label><input id="uo" type="number" min="1" max="999" value="${x.ord}"></div>
        <div class="field"><label for="up">${t('cur.periodsLabel')}</label><input id="up" type="number" min="0" max="500" value="${x.periods ?? ''}"></div></div>
      <div class="field"><label for="ud">${t('cur.doc')}</label><input id="ud" value="${x.docId || sy.guideDocId || ''}"></div>
      <div class="grid" style="grid-template-columns:1fr 1fr">
        <div class="field"><label for="uf">${t('cur.from')}</label><input id="uf" type="number" min="1" value="${x.fromPage ?? ''}"></div>
        <div class="field"><label for="uu">${t('cur.to')}</label><input id="uu" type="number" min="1" value="${x.toPage ?? ''}"></div></div>
      <div class="field"><label for="ur">${t('cur.review')}</label><select id="ur">${['draft', 'approved'].map((r) =>
        raw(html`<option value="${r}" ${raw(r === x.review ? 'selected' : '')}>${t(`review.${r}`)}</option>`))}</select></div>
      <p class="err" role="alert"></p><button class="btn" style="width:100%">${t('act.save')}</button></form>`);
  const f = p.querySelector('#f');
  const num = (el) => (el.value === '' ? null : Number(el.value));
  f.onsubmit = (ev) => {
    ev.preventDefault();
    const body = { title: f.ut.value, titleEn: f.ue.value || null, term: num(f.um), ord: num(f.uo), periods: num(f.up), review: f.ur.value };
    if (f.ud.value && num(f.uf) && num(f.uu)) Object.assign(body, { docId: f.ud.value.trim(), fromPage: num(f.uf), toPage: num(f.uu) });
    busy(ev.submitter, async () => {
      await api('POST', `/api/curriculum/units/${encodeURIComponent(x.id)}`, body);
      toast(t('act.saved')); closeSheet(); ctx.render();
    }, f.querySelector('.err'));
  };
}
