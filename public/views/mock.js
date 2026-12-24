// Mock exams: a whole past paper or a mixed paper per subject, on one page with a timer. Nothing is marked until
// the pupil hands in (or time runs out); then the score, marks by unit (weakest first) and every answer with its
// reason. Routes: #/mock, #/mock/paper/<doc id>, #/mock/subject/<subject>.
import { api } from '../api.js';
import { t, lang } from '../i18n.js';
import { html, raw, icon, busy, toast } from '../ui.js';
import { sfx, celebrate } from '../fun.js';

const GRADES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export default async function mock(ctx) {
  const { main, args, state } = ctx;
  const u = state.me.user;
  const child = u.secret_kind === 'pin';
  const grade = child ? u.grade : Number(sessionStorage.getItem('practiceGrade')) || u.grade || 5;
  const ml = child ? u.lang || 'si' : sessionStorage.getItem('practiceLang') || u.lang || lang;
  const [kind, ref] = args;

  if (!kind) {
    const d = await api('GET', `/api/mock?grade=${grade}&lang=${ml}`);
    const pickers = child ? '' : raw(html`<div class="row" style="margin:6px 0 14px">
      <select id="pg" style="width:auto" aria-label="${t('grade.label')}">${GRADES.map((g) => raw(html`<option value="${g}" ${raw(g === grade ? 'selected' : '')}>${t('grade.n', { n: g })}</option>`))}</select>
      <select id="pl" style="width:auto" aria-label="${t('lib.lang')}">${['si', 'en', 'ta'].map((l) => raw(html`<option value="${l}" ${raw(l === ml ? 'selected' : '')}>${t(`lang.${l}`)}</option>`))}</select></div>`);
    const bySubject = {};
    d.papers.forEach((p) => (bySubject[p.subject] ||= []).push(p));
    main.innerHTML = html`<h1>${t('mock.title')}</h1><p class="soft">${t('mock.intro')}</p>${pickers}
      ${d.history.length ? raw(html`<section class="card"><h2>${t('mock.history')}</h2>${d.history.map((h) => raw(html`<p class="row" style="margin:4px 0">
        <span class="grow">${h.title || t(`subject.${h.ref}`)}</span><span class="small soft">${new Date(h.at * 1000).toLocaleDateString()}</span>
        <span class="chip ${h.score / h.total >= 0.7 ? 'ok' : h.score / h.total < 0.4 ? 'warn' : ''}">${h.score}/${h.total}</span></p>`))}</section>`) : ''}
      ${d.subjects.length ? raw(html`<section class="card" style="margin-top:14px"><h2>${t('mock.mixed')}</h2><p class="small soft">${t('mock.mixedHint', { n: d.mixed, m: d.mixedMinutes })}</p>
        <div class="row">${d.subjects.map((s) => raw(html`<a class="btn small ghost" href="#/mock/subject/${encodeURIComponent(s.subject)}">${t(`subject.${s.subject}`)}</a>`))}</div></section>`) : ''}
      ${Object.keys(bySubject).length ? Object.entries(bySubject).map(([s, ps]) => raw(html`<section class="card" style="margin-top:14px"><h2>${t(`subject.${s}`)}</h2>
        ${ps.map((p) => raw(html`<p class="row" style="margin:4px 0"><a class="grow" href="#/mock/paper/${encodeURIComponent(p.id)}">${p.title}</a>
          <span class="small soft">${t('mock.size', { n: p.questions, m: p.minutes })}</span></p>`))}</section>`))
        : raw(html`<p class="card">${t('mock.none')}</p>`)}`;
    main.querySelector('#pg')?.addEventListener('change', (e) => { sessionStorage.setItem('practiceGrade', e.target.value); ctx.render(); });
    main.querySelector('#pl')?.addEventListener('change', (e) => { sessionStorage.setItem('practiceLang', e.target.value); ctx.render(); });
    return;
  }

  const key = kind === 'paper' ? 'paper' : 'subject';
  const ex = await api('GET', `/api/mock/start?grade=${grade}&lang=${ml}&${key}=${encodeURIComponent(ref || '')}`).catch(() => null);
  if (!ex) return (main.innerHTML = html`<a class="small" href="#/mock">${icon.left}${t('mock.title')}</a><p class="card">${t('mock.none')}</p>`);
  const title = ex.title || `${t('mock.mixed')}: ${t(`subject.${ex.ref}`)}`;
  const given = {};
  const started = Date.now();
  let left = ex.minutes * 60;
  main.innerHTML = html`<a class="small" href="#/mock">${icon.left}${t('mock.title')}</a><h1>${title}</h1>
    <div class="card row" style="position:sticky;top:8px;z-index:5"><b id="tm" aria-live="off">${clock(left)}</b>
      <span class="grow small soft" id="cnt">${t('mock.answered', { n: 0, m: ex.questions.length })}</span>
      <button class="btn" id="hand">${t('mock.handIn')}</button></div>
    <ol style="padding-left:0;list-style:none">${ex.questions.map((q, i) => raw(html`<li class="card mq" data-id="${q.id}" style="margin-top:12px">
      <p class="small soft" style="margin:0">${t('mock.q', { n: i + 1 })}</p>
      ${q.needsPicture && q.image ? raw(html`<img src="${q.image}" alt="" loading="lazy" style="max-width:100%;max-height:320px;border-radius:8px">`) : ''}
      <p style="white-space:pre-wrap">${q.stem}</p>
      ${q.kind === 'mcq' ? raw(html`<div role="radiogroup">${q.options.map((o, k) => raw(html`<label class="row" style="margin:4px 0;cursor:pointer">
        <input type="radio" name="q${q.id}" value="${k}" style="width:auto"><span>${o}</span></label>`))}</div>`)
        : raw(html`<input name="q${q.id}" autocomplete="off" aria-label="${t('practice.yourAnswer')}" placeholder="${t('practice.yourAnswer')}">`)}
      <div class="res"></div></li>`))}</ol>`;
  const count = () => main.querySelector('#cnt') && (main.querySelector('#cnt').textContent = t('mock.answered', { n: Object.values(given).filter(Boolean).length, m: ex.questions.length }));
  main.querySelectorAll('.mq input').forEach((el) => el.addEventListener('input', () => { given[el.closest('.mq').dataset.id] = el.value.trim(); count(); }));
  main.querySelectorAll('.mq input[type=radio]').forEach((el) => el.addEventListener('change', () => { given[el.closest('.mq').dataset.id] = el.value; count(); }));
  const tick = setInterval(() => {
    if (!document.body.contains(main.querySelector('#tm'))) return clearInterval(tick);
    left -= 1;
    main.querySelector('#tm').textContent = clock(Math.max(0, left));
    if (left === 300) toast(t('mock.fiveLeft'));
    if (left <= 0) { clearInterval(tick); hand(true); }
  }, 1000);
  const btn = main.querySelector('#hand');
  btn.onclick = () => {
    const blank = ex.questions.length - Object.values(given).filter(Boolean).length;
    if (blank && !confirm(t('mock.confirm', { n: blank }))) return;
    hand(false);
  };

  function hand(timeUp) {
    clearInterval(tick);
    busy(btn, async () => {
      const r = await api('POST', '/api/mock/submit', { kind: ex.kind, ref: ex.ref, title, grade: ex.grade, lang: ex.lang,
        seconds: Math.round((Date.now() - started) / 1000), answers: ex.questions.map((q) => ({ id: q.id, given: given[q.id] || '' })) });
      const pct = Math.round((100 * r.score) / r.total);
      if (pct >= 80) { sfx('win'); celebrate(); }
      main.querySelectorAll('.mq input').forEach((el) => (el.disabled = true));
      r.results.forEach((x) => {
        const li = main.querySelector(`.mq[data-id="${x.id}"]`);
        const q = ex.questions.find((y) => y.id === x.id);
        const ans = q.kind === 'mcq' ? `${Number(x.answer) + 1}. ${q.options[Number(x.answer)] ?? ''}` : x.answer;
        li.style.borderLeft = `6px solid var(${x.correct ? '--ok' : '--danger'})`;
        li.querySelector('.res').innerHTML = html`<p class="small" style="margin:8px 0 0"><b>${x.correct ? t('practice.right') : t('practice.answerIs')}</b>
          ${x.correct ? '' : ` ${ans}`}${x.answerFrom === 'ai' ? raw(html` <span class="chip">${t('practice.aiAnswer')}</span>`) : ''}</p>
          ${x.explanation ? raw(html`<p class="small soft" style="margin:4px 0 0">${x.explanation}</p>`) : ''}`;
      });
      main.querySelector('#hand').parentElement.outerHTML = html`<section class="card" style="margin-top:12px">
        ${timeUp ? raw(html`<p class="chip warn">${t('mock.timeUp')}</p>`) : ''}
        <h2 style="margin:4px 0">${t('mock.score', { n: r.score, m: r.total, p: pct })}</h2>
        <p class="soft">${t(pct >= 80 ? 'practice.great' : 'practice.keepGoing')}</p>
        <table><thead><tr><th>${t('mock.unit')}</th><th>${t('class.right')}</th></tr></thead><tbody>${r.units.map((x) => raw(html`<tr>
          <td>${x.unit || t('practice.otherUnit')}</td><td><span class="chip ${x.right / x.total >= 0.7 ? 'ok' : x.right / x.total < 0.4 ? 'warn' : ''}">${x.right}/${x.total}</span></td></tr>`))}</tbody></table>
        <p class="row" style="margin-top:10px"><a class="btn" href="#/mock">${t('mock.another')}</a>
          <a class="btn ghost" href="#/practice/${encodeURIComponent(ex.questions[0].subject)}/missed">${t('practice.missed')}</a></p></section>`;
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }
}
