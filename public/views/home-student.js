// Student home. Grades in ui.childModeGrades get the big-tile child look; every tile can be read aloud.
import { api } from '../api.js';
import { levelCard, levelUp } from '../fun.js';
import { t, lang } from '../i18n.js';
import { html, raw, icon, initials, speak, subjectIcon, subjectPhoto, art, bySubject, badgeStrip, wireBadges, face } from '../ui.js';

export default async function homeStudent({ main, state, isChild }) {
  const u = state.me.user;
  const tree = await api('GET', `/api/curriculum?grade=${u.grade}&lang=${u.lang || lang}`).catch(() => ({ syllabi: [] }));
  const subjects = tree.syllabi.filter((y) => y.units.length).sort(bySubject);
  // The real next lesson from reading progress; before any reading (or if that fails), Maths lesson 1.
  const prog = await api('GET', `/api/users/${u.id}/progress`).catch(() => null);
  const first = subjects.find((y) => y.subject === 'mathematics') || subjects[0];
  const unit = prog?.next || first?.units[0];
  const heroHref = unit?.id ? `#/lesson/${encodeURIComponent(unit.id)}` : `#/curriculum/${u.grade}/${first?.id}`;
  // The newest class notices (two at most), with read-aloud for children who cannot read them yet.
  const board = await api('GET', `/api/users/${u.id}/board`).catch(() => null);
  const notices = (board?.classes || []).flatMap((c) => c.notices).sort((x, y) => y.createdAt - x.createdAt).slice(0, 2);
  const sc = await api('GET', '/api/scores').catch(() => null);
  const pr = await api('GET', '/api/practice/me').catch(() => null);
  const goal = pr ? Math.min(100, Math.round((pr.today / pr.goal) * 100)) : 0;
  if (sc) levelUp(sc.total, u.id);
  const hour = new Date().getHours();
  const greet = t(hour < 12 ? 'student.morning' : hour < 17 ? 'student.afternoon' : 'student.evening', { name: u.name.split(' ')[0] });
  const say = (text) => raw(html`<button type="button" class="icon-btn" data-say="${text}" aria-label="${t('student.readAloud')}: ${text}">${icon.speak}</button>`);

  const welcome = state.settings['ui.welcome'];
  main.innerHTML = html`
    ${welcome ? raw(html`<div class="card welcome">${icon.star}<span>${welcome}</span></div>`) : ''}
    <div class="hello"><span class="avatar">${face(u)}</span>
      <div class="grow"><h1>${greet}</h1><p class="soft" style="margin:0">${t('grade.n', { n: u.grade })}</p></div>${say(greet)}</div>
    ${sc ? levelCard(sc.total) : ''}
    ${raw(badgeStrip(prog, t))}
    ${unit ? raw(html`<a class="card hero" href="${heroHref}" style="display:block;text-decoration:none">
      <div class="small" style="opacity:.85">${t('student.today')}</div>
      <h2 style="margin:6px 0 12px;font-size:22px">${unit.title}</h2>
      <span class="btn accent">${icon.right}${t('student.start')}</span></a>`) : ''}
    ${pr ? raw(html`<a class="card" href="#/practice${pr.weakest ? `/${pr.weakest}` : ''}" style="display:block;text-decoration:none;color:inherit">
      <div class="row"><b class="grow">${t('practice.daily', { n: pr.today, goal: pr.goal })}</b>${pr.streak ? raw(html`<span class="chip">${t('practice.streak', { n: pr.streak })}</span>`) : ''}</div>
      <div class="xp-bar" role="progressbar" aria-valuenow="${goal}" aria-valuemin="0" aria-valuemax="100" style="margin:8px 0"><span style="width:${goal}%"></span></div>
      <span class="small soft">${pr.weakest ? t('practice.tryWeak', { s: t(`subject.${pr.weakest}`) }) : t('practice.startHint')}</span></a>`) : ''}
    ${notices.map((x) => raw(html`<article class="card notice"><div class="row"><span class="chip">${t('notice.chip')}</span>
      <h2 class="grow" style="margin:0;font-size:18px">${x.title}</h2>${say(`${x.title}. ${x.body}`)}</div>
      ${x.day ? raw(html`<p class="small soft" style="margin:4px 0">${t('notice.on', { d: x.day })}</p>`) : ''}<p style="margin:4px 0">${x.body}</p></article>`))}
    <div class="sec"><h2>${t('student.subjects')}</h2></div>
    <div class="tiles">${subjects.map((y) => raw(html`<a class="tile" href="#/curriculum/${u.grade}/${y.id}">${art(subjectPhoto(y.subject))}
        <span class="row" style="justify-content:space-between"><span class="ico">${subjectIcon(y.subject)}</span>${say(t(`subject.${y.subject}`))}</span>
        <b>${t(`subject.${y.subject}`)}</b>
        <span class="small">${t('student.lessons', { n: y.units.length })}</span></a>`))}
      <a class="tile" href="#/library">${art('school/library')}<span class="ico">${icon.book}</span><b>${t('nav.books')}</b><span class="small">${t('student.allBooks')}</span></a>
      <a class="tile" href="#/lab">${art('school/microscope')}<span class="ico">${icon.globe}</span><b>${t('lab.title')}</b><span class="small">${t('lab.tileHint')}</span></a>
      <a class="tile" href="#/tree">${art('plants/bo-tree')}<span class="ico">${icon.leaf}</span><b>${t('tree.title')}</b><span class="small">${t('tree.tileHint')}</span></a>
      <a class="tile" href="#/maps">${art('school/world-map')}<span class="ico">${icon.map}</span><b>${t('maps.title')}</b><span class="small">${t('maps.tileHint')}</span></a>
      <a class="tile" href="#/pictures">${art('school/camera')}<span class="ico">${icon.star}</span><b>${t('pics.title')}</b><span class="small">${t('pics.tileHint')}</span></a>
      <a class="tile" href="#/ask">${art('school/question-mark')}<span class="ico">${icon.search}</span><b>${t('ask.title')}</b><span class="small">${t('ask.tileHint')}</span></a></div>
    ${subjects.length ? '' : raw(html`<div class="card empty">${t('student.noSubjects')}</div>`)}
    ${isChild() ? '' : raw(html`<p class="small soft" style="margin-top:16px">${t('student.bigMode')}</p>`)}`;

  wireBadges(main, t);
  main.querySelectorAll('[data-say]').forEach((b) => (b.onclick = (ev) => {
    ev.preventDefault(); ev.stopPropagation();
    if (!speak(b.dataset.say, u.lang || lang)) b.disabled = true;
  }));
}
