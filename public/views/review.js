// Review queue for reviewers and platform admins: AI-made practice questions and lesson drafts, filtered by grade,
// language and subject. Approve or hide questions one by one or all on screen; approve lessons as they are.
import { api } from '../api.js';
import { t } from '../i18n.js';
import { html, raw, toast, busy } from '../ui.js';

const GRADES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];

export default async function review(ctx) {
  const { main } = ctx;
  const f = JSON.parse(sessionStorage.getItem('reviewf') || '{"grade":"0","lang":"","subject":""}');
  let d;
  try {
    d = await api('GET', `/api/review?${new URLSearchParams(f)}`);
  } catch {
    main.innerHTML = html`<p class="card">${t('review.notReviewer')}</p>`;
    return;
  }
  const sel = (name, opts, cur) => raw(html`<select name="${name}" style="width:auto" aria-label="${t(`review.${name}`)}">${opts.map(([v, l]) =>
    raw(html`<option value="${v}" ${raw(String(v) === String(cur) ? 'selected' : '')}>${l}</option>`))}</select>`);
  const ans = (q) => (q.kind === 'mcq' ? `${Number(q.answer) + 1}. ${q.options[Number(q.answer)] ?? '?'}` : q.answer);
  main.innerHTML = html`<h1>${t('review.title')}</h1><p class="soft">${t('review.intro')}</p>
    <form id="rf" class="row" style="margin:8px 0 14px">
      ${sel('grade', GRADES.map((g) => [g, g ? t('grade.n', { n: g }) : t('lib.allGrades')]), f.grade)}
      ${sel('lang', [['', t('review.allLangs')], ['si', t('lang.si')], ['en', t('lang.en')], ['ta', t('lang.ta')]], f.lang)}
      ${sel('subject', [['', t('lib.allSubjects')], ...d.subjects.map((x) => [x.subject, `${t(`subject.${x.subject}`)} (${x.drafts})`])], f.subject)}</form>
    <section class="card"><div class="row" style="justify-content:space-between"><h2>${t('review.questions')}</h2>
      ${d.questions.length ? raw(html`<button class="btn small" id="all">${t('review.approveAll', { n: d.questions.length })}</button>`) : ''}</div>
      ${d.questions.length ? '' : raw(html`<p class="soft">${t('review.noneQ')}</p>`)}
      ${raw(d.questions.map((q) => html`<article class="rq" data-id="${q.id}" style="border-top:1px solid var(--line);padding:10px 0">
        <p class="soft small">${t('grade.n', { n: q.grade })} · ${t(`subject.${q.subject}`)} · ${q.paper}${q.n ? ` · ${q.n}` : ''}${q.unit ? ` · ${q.unit}` : ''}</p>
        ${q.needsPicture && q.image ? raw(html`<img src="${q.image}" alt="" loading="lazy" style="max-width:100%;max-height:260px;border-radius:8px">`) : ''}
        <p style="white-space:pre-wrap">${q.stem}</p>
        ${q.kind === 'mcq' ? raw(html`<ol style="margin:4px 0">${q.options.map((o, k) => raw(html`<li ${raw(k === Number(q.answer) ? 'style="font-weight:700;color:var(--ok)"' : '')}>${o}</li>`))}</ol>`) : ''}
        <p class="small"><b>${t('practice.answerIs')}:</b> ${ans(q)} <span class="chip">${t(q.answerFrom === 'paper' ? 'review.fromPaper' : 'review.fromAi')}</span></p>
        ${q.explanation ? raw(html`<p class="soft small">${q.explanation}</p>`) : ''}
        <p class="row"><button class="btn small" data-r="approved">${t('practice.approve')}</button><button class="btn small ghost" data-r="hidden">${t('practice.hide')}</button></p></article>`).join(''))}
    </section>
    <section class="card" style="margin-top:14px"><h2>${t('review.pages')}</h2><p class="soft small">${t('review.pagesIntro')}</p>
      ${d.pages?.length ? '' : raw(html`<p class="soft">${t('review.noneP')}</p>`)}
      ${raw((d.pages || []).map((p) => html`<article class="rp" data-doc="${p.doc}" data-n="${p.n}" style="border-top:1px solid var(--line);padding:10px 0">
        <p class="soft small">${t('grade.n', { n: p.grade })}${p.subject ? ` · ${t(`subject.${p.subject}`)}` : ''} · ${p.title} · ${t('review.pageN', { n: p.n })}</p>
        <div class="row" style="align-items:flex-start;gap:12px;flex-wrap:wrap">
          ${p.image ? raw(html`<a href="${p.image}" target="_blank" rel="noopener" style="flex:1 1 280px"><img src="${p.image}" alt="${t('review.pageN', { n: p.n })}" loading="lazy" style="width:100%;border-radius:8px;border:1px solid var(--line)"></a>`) : ''}
          <textarea aria-label="${t('review.pageText')}" lang="${p.lang}" style="flex:1 1 280px;min-height:320px">${p.text}</textarea></div>
        <p class="row"><button class="btn small" data-a="save">${t('review.pageSave')}</button><button class="btn small ghost" data-a="ok">${t('review.pageOk')}</button></p></article>`).join(''))}
    </section>
    <section class="card" style="margin-top:14px"><div class="row" style="justify-content:space-between"><h2>${t('review.lessons')}</h2>
      ${d.lessons.length ? raw(html`<button class="btn small" id="allL">${t('review.approveAll', { n: d.lessons.length })}</button>`) : ''}</div>
      ${d.lessons.length ? '' : raw(html`<p class="soft">${t('review.noneL')}</p>`)}
      ${raw(d.lessons.map((l) => html`<p class="row rl" style="justify-content:space-between;margin:6px 0" data-u="${l.unit}" data-k="${l.kind}" data-l="${l.lang}">
        <a href="#/lesson/${encodeURIComponent(l.unit)}/${l.kind}">${t('grade.n', { n: l.grade })} · ${t(`subject.${l.subject}`)} · ${l.title} · ${t(`lesson.${l.kind}`)} (${t(`lang.${l.lang}`)})</a>
        <button class="btn small ghost">${t('practice.approve')}</button></p>`).join(''))}</section>`;

  main.querySelector('#rf').onchange = (e) => {
    const v = Object.fromEntries(new FormData(e.currentTarget).entries());
    if (e.target.name !== 'subject') v.subject = '';
    sessionStorage.setItem('reviewf', JSON.stringify(v));
    ctx.render();
  };
  const setQ = async (ids, r) => {
    await api('POST', '/api/practice/review', { ids, review: r });
    ids.forEach((id) => main.querySelector(`.rq[data-id="${id}"]`)?.remove());
    toast(t(r === 'approved' ? 'review.doneApprove' : 'practice.hidden', { n: ids.length }));
  };
  main.querySelectorAll('.rq button').forEach((b) => { b.onclick = () => busy(b, () => setQ([Number(b.closest('.rq').dataset.id)], b.dataset.r)); });
  const all = main.querySelector('#all');
  if (all) all.onclick = () => busy(all, async () => { await setQ([...main.querySelectorAll('.rq')].map((x) => Number(x.dataset.id)), 'approved'); ctx.render(); });
  main.querySelectorAll('.rp button').forEach((b) => { b.onclick = () => busy(b, async () => {
    const art = b.closest('.rp');
    await api('POST', '/api/review/pages', { doc: art.dataset.doc, n: Number(art.dataset.n), ...(b.dataset.a === 'save' ? { text: art.querySelector('textarea').value } : {}) });
    art.remove();
    toast(t('review.pageDone'));
  }); });
  const setL = async (rows) => {
    await api('POST', '/api/review/lessons', { items: rows.map((r) => ({ unit: r.dataset.u, kind: r.dataset.k, lang: r.dataset.l })) });
    rows.forEach((r) => r.remove());
    toast(t('review.doneApprove', { n: rows.length }));
  };
  main.querySelectorAll('.rl button').forEach((b) => { b.onclick = () => busy(b, () => setL([b.closest('.rl')])); });
  const allL = main.querySelector('#allL');
  if (allL) allL.onclick = () => busy(allL, async () => { await setL([...main.querySelectorAll('.rl')]); ctx.render(); });
}
