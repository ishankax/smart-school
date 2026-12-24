// Teacher home: my orgs, join requests to approve, my students, create a tuition class, join an org.
import { api } from '../api.js';
import { t } from '../i18n.js';
import { html, raw, openSheet, closeSheet, busy, initials, icon, toast, face } from '../ui.js';

const LEADS = new Set(['teacher', 'school_admin', 'platform_admin']);

export default async function homeTeacher(ctx) {
  const { main, state } = ctx;
  const mine = state.me.memberships.filter((m) => m.orgId !== 1);
  const led = mine.filter((m) => m.status === 'active' && LEADS.has(m.role));
  const lists = await Promise.all(led.map((m) =>
    api('GET', `/api/orgs/${m.orgId}/members`).then((r) => r.members.map((x) => ({ ...x, org: m }))).catch(() => [])));
  const people = lists.flat();
  const pending = people.filter((p) => p.status === 'pending');
  const students = people.filter((p) => p.status === 'active' && p.role === 'student');
  const { children } = await api('GET', '/api/children').catch(() => ({ children: [] }));
  const { classes } = await api('GET', '/api/classes').catch(() => ({ classes: [] }));

  const welcome = state.settings['ui.welcome'];
  main.innerHTML = html`
    ${welcome ? raw(html`<div class="card welcome">${icon.star}<span>${welcome}</span></div>`) : ''}
    <div class="hello"><span class="avatar">${face(state.me.user)}</span>
      <div><h1>${t('home.hello', { name: state.me.user.name.split(' ')[0] })}</h1>
      <p class="soft" style="margin:0">${t('teacher.summary', { orgs: led.length, students: students.length + children.length })}</p></div></div>
    <div class="row" style="margin-bottom:8px">
      <button class="btn" id="new">${icon.plus}${t('teacher.newClass')}</button>
      <button class="btn ghost" id="join">${icon.link}${t('teacher.join')}</button>
      <a class="btn ghost" href="#/children">${t('parent.addChild')}</a>
      <a class="btn accent" href="#/smartboard">${icon.star}${t('sb.title')}</a></div>

    <div class="sec"><h2>${t('class.mine')}</h2>
      ${led.length ? raw(html`<button class="btn ghost small" id="addClass">${icon.plus}${t('class.add')}</button>`) : ''}</div>
    <div class="grid">${classes.length ? classes.map((c) => raw(html`<a class="card" href="#/class/${c.id}/attendance">
        <h3>${c.name}</h3><p class="small soft" style="margin:4px 0 0">${t('grade.n', { n: c.grade })} · ${c.orgName}</p>
        <p class="small soft" style="margin:4px 0 0">${t('class.count', { n: c.students })}</p></a>`))
      : raw(html`<div class="card empty">${t(led.length ? 'class.none' : 'class.needOrg')}</div>`)}</div>

    <div class="sec"><h2>${t('teacher.requests')}</h2><span class="chip ${pending.length ? 'warn' : ''}">${pending.length}</span></div>
    <div class="card list" id="req">${pending.length ? pending.map((p) => raw(html`<div>
        <span class="avatar" style="width:40px;height:40px;font-size:15px">${initials(p.name)}</span>
        <div class="grow"><b>${p.name}</b><div class="small soft">${t(`role.${p.role}`)} · ${p.org.orgName}</div></div>
        <button class="icon-btn" style="background:var(--primary);color:var(--on-primary)" data-ok="${p.id}" aria-label="${t('act.approve')} ${p.name}">${icon.ok}</button>
        <button class="icon-btn" data-no="${p.id}" aria-label="${t('act.reject')} ${p.name}">${icon.no}</button></div>`))
      : raw(html`<p class="empty">${t('teacher.noRequests')}</p>`)}</div>

    <div class="sec"><h2>${t('teacher.myOrgs')}</h2></div>
    <div class="grid">${mine.length ? mine.map((m) => raw(html`<div class="card">
        <h3>${m.orgName}</h3><p class="small soft" style="margin:4px 0 0">${t(`org.${m.orgType}`)} · ${t(`role.${m.role}`)}
        ${m.status === 'pending' ? raw(html` · <span class="chip warn">${t('status.pending')}</span>`) : ''}</p>
        <p class="small soft" style="margin:4px 0 0">${t('teacher.orgId', { id: m.orgId })}</p></div>`))
      : raw(html`<div class="card empty">${t('teacher.noOrgs')}</div>`)}</div>

    <div class="sec"><h2>${t('teacher.students')}</h2></div>
    <div class="card list">${[...children.map((c) => ({ name: c.name, sub: t('grade.n', { n: c.grade }) })),
      ...students.map((s) => ({ name: s.name, sub: s.org.orgName }))].map((s) => raw(html`<div>
        <span class="avatar" style="width:40px;height:40px;font-size:15px">${initials(s.name)}</span>
        <div class="grow"><b>${s.name}</b><div class="small soft">${s.sub}</div></div></div>`)).join('') || raw(html`<p class="empty">${t('teacher.noStudents')}</p>`)}</div>`;

  const decide = (id, verb) => (ev) => busy(ev.currentTarget, async () => {
    await api('POST', `/api/memberships/${id}/${verb}`, {});
    toast(t(verb === 'approve' ? 'teacher.approved' : 'teacher.rejected'));
    ctx.render();
  });
  main.querySelectorAll('[data-ok]').forEach((b) => (b.onclick = decide(b.dataset.ok, 'approve')));
  main.querySelectorAll('[data-no]').forEach((b) => (b.onclick = decide(b.dataset.no, 'reject')));
  main.querySelector('#new').onclick = () => newClass(ctx);
  main.querySelector('#join').onclick = () => joinOrg(ctx);
  const add = main.querySelector('#addClass');
  if (add) add.onclick = () => addClass(ctx, led);
}

function newClass(ctx) {
  const p = openSheet(html`<h2>${t('teacher.newClass')}</h2><p class="soft">${t('teacher.newClassLead')}</p>
    <form id="f"><div class="field"><label for="ne">${t('org.nameEn')}</label><input id="ne" required maxlength="80"></div>
      <div class="field"><label for="ns">${t('org.nameSi')}</label><input id="ns" maxlength="80"></div>
      <p class="err" role="alert"></p><button class="btn" style="width:100%">${t('act.create')}</button></form>`);
  const f = p.querySelector('#f');
  f.onsubmit = (ev) => {
    ev.preventDefault();
    busy(ev.submitter, async () => {
      await api('POST', '/api/orgs', { type: 'tuition', nameEn: f.ne.value, nameSi: f.ns.value || null, funding: 'private' });
      closeSheet(); await ctx.refreshMe(); ctx.render();
    }, f.querySelector('.err'));
  };
}

function joinOrg(ctx) {
  const p = openSheet(html`<h2>${t('teacher.join')}</h2><p class="soft">${t('teacher.joinLead')}</p>
    <form id="f"><div class="field"><label for="oi">${t('teacher.orgIdLabel')}</label><input id="oi" inputmode="numeric" required></div>
      <div class="field"><label for="jr">${t('teacher.joinAs')}</label><select id="jr">
        ${['teacher', 'parent', 'student'].map((r) => raw(html`<option value="${r}">${t(`role.${r}`)}</option>`))}</select></div>
      <p class="err" role="alert"></p><button class="btn" style="width:100%">${t('teacher.sendRequest')}</button></form>`);
  const f = p.querySelector('#f');
  f.onsubmit = (ev) => {
    ev.preventDefault();
    busy(ev.submitter, async () => {
      await api('POST', `/api/orgs/${Number(f.oi.value)}/join`, { role: f.jr.value });
      toast(t('teacher.requestSent')); closeSheet(); await ctx.refreshMe(); ctx.render();
    }, f.querySelector('.err'));
  };
}

function addClass(ctx, led) {
  const p = openSheet(html`<h2>${t('class.add')}</h2>
    <form id="f"><div class="field"><label for="co">${t('class.org')}</label><select id="co">
        ${led.map((m) => raw(html`<option value="${m.orgId}">${m.orgName}</option>`))}</select></div>
      <div class="field"><label for="cn">${t('class.name')}</label><input id="cn" required maxlength="60" placeholder="3 A"></div>
      <div class="row"><div class="field grow"><label for="cg">${t('class.grade')}</label><select id="cg">
        ${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].map((g) => raw(html`<option value="${g}">${t('grade.n', { n: g })}</option>`))}</select></div>
      <div class="field grow"><label for="cl">${t('class.lang')}</label><select id="cl">
        ${[['si', 'සිංහල'], ['en', 'English'], ['ta', 'தமிழ்']].map(([l, name]) => raw(html`<option value="${l}">${name}</option>`))}</select></div></div>
      <p class="err" role="alert"></p><button class="btn" style="width:100%">${t('act.create')}</button></form>`);
  const f = p.querySelector('#f');
  f.onsubmit = (ev) => {
    ev.preventDefault();
    busy(ev.submitter, async () => {
      const r = await api('POST', '/api/classes', { orgId: Number(f.co.value), grade: Number(f.cg.value), name: f.cn.value, lang: f.cl.value });
      closeSheet(); ctx.go(`#/class/${r.class.id}/students`);
    }, f.querySelector('.err'));
  };
}
