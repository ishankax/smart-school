// Exam practice from past-paper questions (like exams.eudora.lk): pick a subject, then a unit or "all", answer
// ten questions one at a time with the answer and a short reason after each, then a score and a round of the
// ones missed. Routes: #/practice, #/practice/<subject>, #/practice/<subject>/<unit|all|missed>.
import { api } from '../api.js';
import { t, lang } from '../i18n.js';
import { html, raw, icon, art, subjectPhoto, esc, toast } from '../ui.js';
import { sfx, celebrate } from '../fun.js';

const GRADES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];

export default async function practice(ctx) {
  const { main, args, state } = ctx;
  const u = state.me.user;
  const child = u.secret_kind === 'pin';
  const grade = child ? u.grade : Number(sessionStorage.getItem('practiceGrade')) || u.grade || 5;
  const pl = child ? u.lang || 'si' : sessionStorage.getItem('practiceLang') || u.lang || lang;
  const [subject, which] = args;
  const q = (extra) => `/api/practice?grade=${grade}&lang=${pl}${extra}`;
  const pickers = child ? '' : raw(html`<div class="row" style="margin:6px 0 14px">
    <select id="pg" style="width:auto" aria-label="${t('grade.label')}">${GRADES.map((g) => raw(html`<option value="${g}" ${raw(g === grade ? 'selected' : '')}>${t('grade.n', { n: g })}</option>`))}</select>
    <select id="pl" style="width:auto" aria-label="${t('lib.lang')}">${['si', 'en', 'ta'].map((l) => raw(html`<option value="${l}" ${raw(l === pl ? 'selected' : '')}>${t(`lang.${l}`)}</option>`))}</select></div>`);
  const wire = () => {
    main.querySelector('#pg')?.addEventListener('change', (e) => { sessionStorage.setItem('practiceGrade', e.target.value); location.hash = '#/practice'; ctx.render(); });
    main.querySelector('#pl')?.addEventListener('change', (e) => { sessionStorage.setItem('practiceLang', e.target.value); location.hash = '#/practice'; ctx.render(); });
  };

  if (!subject) {
    const d = await api('GET', q(''));
    main.innerHTML = html`<h1>${t('practice.title')}</h1><p class="soft">${t('practice.intro')}</p>${pickers}
      <p><a class="btn accent" href="#/mock">${icon.star}${t('mock.title')}</a></p>
      ${d.subjects.length ? raw(html`<div class="grid">${d.subjects.map((s) => raw(html`<a class="card tile" href="#/practice/${encodeURIComponent(s.subject)}">
        ${art(subjectPhoto(s.subject))}<b>${t(`subject.${s.subject}`)}</b>
        <span class="soft small">${t('practice.count', { n: s.total, m: s.mastered })}</span></a>`))}</div>`)
        : raw(html`<p class="card">${t('practice.none')}</p>`)}`;
    return wire();
  }

  if (!which) {
    const d = await api('GET', q(`&subject=${encodeURIComponent(subject)}&unit=__none__`));
    const base = `#/practice/${encodeURIComponent(subject)}`;
    main.innerHTML = html`<a class="small" href="#/practice">${icon.left}${t('practice.title')}</a>
      <h1>${t(`subject.${subject}`)}</h1>
      <p class="row"><a class="btn" href="${base}/all">${icon.star}${t('practice.start')}</a>
        <a class="btn ghost" href="${base}/missed">${t('practice.missed')}</a>
        <a class="btn ghost" href="${base}/cards">${t('practice.cards')}</a></p>
      <section class="card"><h2>${t('practice.byUnit')}</h2>
      ${raw(d.units.map((x) => html`<p class="row" style="justify-content:space-between;margin:6px 0">
        <span>${x.title || t('practice.otherUnit')} <span class="soft small">${t('practice.count', { n: x.total, m: x.mastered })}</span></span>
        ${x.id ? raw(html`<a class="btn small ghost" href="${base}/${encodeURIComponent(x.id)}">${t('practice.go')}</a>`) : ''}</p>`).join(''))}</section>`;
    return;
  }

  const extra = which === 'missed' || which === 'cards' ? '&missed=1' : which === 'all' ? '' : `&unit=${encodeURIComponent(which)}`;
  const d = await api('GET', q(`&subject=${encodeURIComponent(subject)}${extra}`));
  const back = `#/practice/${encodeURIComponent(subject)}`;
  if (!d.questions.length) {
    main.innerHTML = html`<a class="small" href="${back}">${icon.left}${t(`subject.${subject}`)}</a><p class="card">${t(which === 'missed' || which === 'cards' ? 'practice.noneMissed' : 'practice.none')}</p>`;
    return;
  }
  if (which === 'cards') return cards(main, d.questions, back, subject);
  let i = 0, right = 0;
  const show = () => {
    const x = d.questions[i];
    main.innerHTML = html`<a class="small" href="${back}">${icon.left}${t(`subject.${subject}`)}</a>
      <p class="soft small" aria-live="polite">${t('practice.of', { n: i + 1, total: d.questions.length })} · ${x.paper}${x.n ? ` · ${x.n}` : ''}
        ${x.review !== 'approved' ? raw(html` <span class="chip">${t('practice.aiDraft')}</span>`) : ''}</p>
      <section class="card practice">
        ${x.needsPicture && x.image ? raw(html`<img src="${x.image}" alt="${t('practice.pagePic')}" loading="lazy" style="width:100%;border-radius:12px;margin-bottom:10px">`) : ''}
        <p style="font-size:1.15em;white-space:pre-wrap">${x.stem}</p>
        ${x.kind === 'mcq'
          ? raw(html`<div class="grid" style="gap:8px">${x.options.map((o, k) => raw(html`<button class="btn ghost opt" data-k="${k}" style="justify-content:flex-start;text-align:left">${k + 1}. ${o}</button>`))}</div>`)
          : raw(html`<form id="sf" class="row"><input name="a" autocomplete="off" aria-label="${t('practice.yourAnswer')}" placeholder="${t('practice.yourAnswer')}" style="flex:1"><button class="btn">${t('practice.check')}</button></form>`)}
        <div id="res" aria-live="polite"></div></section>`;
    const send = async (given, btn) => {
      main.querySelectorAll('.opt, #sf button').forEach((b) => { b.disabled = true; });
      const r = await api('POST', '/api/practice/answer', { id: x.id, given: String(given) });
      if (r.correct) right++;
      sfx(r.correct ? 'good' : 'bad');
      if (x.kind === 'mcq') {
        main.querySelector(`.opt[data-k="${r.answer}"]`)?.classList.add('ok');
        if (!r.correct) btn?.classList.add('bad');
      }
      const ans = x.kind === 'mcq' ? `${Number(r.answer) + 1}. ${x.options[Number(r.answer)] ?? ''}` : r.answer;
      main.querySelector('#res').innerHTML = html`<p style="margin-top:12px"><b>${r.correct ? t('practice.right') : t('practice.wrong')}</b>
        ${r.correct ? '' : raw(html`<br>${t('practice.answerIs')} <b>${ans}</b>`)}
        ${r.explanation ? raw(html`<br><span class="soft">${r.explanation}</span>`) : ''}
        ${r.answerFrom === 'ai' ? raw(html`<br><span class="soft small">${t('practice.aiAnswer')}</span>`) : ''}</p>
        ${d.canApprove && !state.me.viewAs ? raw(html`<p class="row"><button class="btn small ghost rv" data-r="approved">${t('practice.approve')}</button>
          <button class="btn small ghost rv" data-r="hidden">${t('practice.hide')}</button></p>`) : ''}
        <button class="btn" id="nx">${i + 1 < d.questions.length ? t('practice.next') : t('practice.finish')}${icon.right}</button>`;
      main.querySelectorAll('.rv').forEach((b) => { b.onclick = async () => {
        await api('POST', '/api/practice/review', { id: x.id, review: b.dataset.r });
        toast(t(b.dataset.r === 'approved' ? 'practice.approved' : 'practice.hidden'));
        main.querySelectorAll('.rv').forEach((v) => { v.disabled = true; });
      }; });
      main.querySelector('#nx').onclick = () => { i++; i < d.questions.length ? show() : done(); };
      main.querySelector('#nx').focus();
    };
    main.querySelectorAll('.opt').forEach((b) => { b.onclick = () => send(b.dataset.k, b); });
    const f = main.querySelector('#sf');
    if (f) { f.a.focus(); f.onsubmit = (e) => { e.preventDefault(); if (f.a.value.trim()) send(f.a.value); }; }
  };
  const done = () => {
    const n = d.questions.length;
    if (right / n >= 0.8) { celebrate(); sfx('win'); }
    main.innerHTML = html`<section class="card" style="text-align:center">
      <h1>${t('practice.score', { n: right, total: n })}</h1><p class="soft">${t(right / n >= 0.8 ? 'practice.great' : 'practice.keepGoing')}</p>
      <p class="row" style="justify-content:center"><a class="btn" href="${back}/${esc(which)}" id="again">${t('practice.again')}</a>
      ${right < n ? raw(html`<a class="btn ghost" href="${back}/missed">${t('practice.missed')}</a>`) : ''}
      <a class="btn ghost" href="${back}">${t(`subject.${subject}`)}</a></p></section>`;
    main.querySelector('#again').onclick = (e) => { e.preventDefault(); ctx.render(); };
  };
  show();
}

// Flashcards from the questions this pupil got wrong: the question on the front, tap to see the answer and why.
function cards(main, qs, back, subject) {
  let i = 0;
  const show = () => {
    const x = qs[i];
    const ans = x.kind === 'mcq' ? x.options[Number(x.answer)] ?? '' : x.answer;
    main.innerHTML = html`<a class="small" href="${back}">${icon.left}${t(`subject.${subject}`)}</a>
      <p class="soft small" aria-live="polite">${t('practice.of', { n: i + 1, total: qs.length })}</p>
      <button class="card flash" id="fc" aria-expanded="false" style="width:100%;min-height:220px;text-align:left;font:inherit;cursor:pointer">
        <p style="font-size:1.15em;white-space:pre-wrap">${x.stem}</p>
        <p class="soft small" id="tap">${t('practice.tap')}</p>
        <div id="back" hidden><hr><p><b>${ans}</b></p>${x.explanation ? raw(html`<p class="soft">${x.explanation}</p>`) : ''}</div></button>
      <p class="row" style="margin-top:12px">${i > 0 ? raw(html`<button class="btn ghost" id="pv">${icon.left}</button>`) : ''}
        <button class="btn" id="nx">${i + 1 < qs.length ? t('practice.next') : t('practice.done')}${icon.right}</button></p>`;
    const fc = main.querySelector('#fc');
    fc.onclick = () => { const open = fc.getAttribute('aria-expanded') !== 'true'; fc.setAttribute('aria-expanded', open); main.querySelector('#back').hidden = !open; main.querySelector('#tap').hidden = open; sfx('tap'); };
    main.querySelector('#nx').onclick = () => { if (i + 1 < qs.length) { i++; show(); } else location.hash = back; };
    const pv = main.querySelector('#pv'); if (pv) pv.onclick = () => { i--; show(); };
  };
  show();
}
