// Parent home: child cards, add a child (username, PIN and link code shown once, printable), link a child by code.
import { api } from '../api.js';
import { t, lang } from '../i18n.js';
import { html, raw, openSheet, closeSheet, busy, initials, icon, formData, toast, badgeStrip, wireBadges, face } from '../ui.js';
import { boardBlock, wireBoard } from './board.js';

export default async function homeParent(ctx) {
  const { main, state } = ctx;
  const { children } = await api('GET', '/api/children');
  const welcome = state.settings['ui.welcome'];
  main.innerHTML = html`
    ${welcome ? raw(html`<div class="card welcome">${icon.star}<span>${welcome}</span></div>`) : ''}
    <div class="hello"><span class="avatar">${face(state.me.user)}</span>
      <div><h1>${t('home.hello', { name: state.me.user.name.split(' ')[0] })}</h1>
      <p class="soft" style="margin:0">${t('parent.childCount', { n: children.length })}</p></div></div>
    <div class="row" style="margin-bottom:16px">
      <button class="btn" id="add">${icon.plus}${t('parent.addChild')}</button>
      <button class="btn ghost" id="link">${icon.link}${t('parent.linkChild')}</button>
      <a class="btn ghost" href="#/pay">${icon.star}${t('pay.title')}</a></div>
    ${children.length ? '' : raw(html`<div class="card empty"><p>${t('parent.noChildren')}</p></div>`)}
    <div class="grid">${children.map((c) => raw(html`<article class="card">
      <div class="row"><span class="avatar">${face(c)}</span>
        <div class="grow"><h2>${c.name}</h2><p class="small soft" style="margin:0">${t('grade.n', { n: c.grade })} · ${c.username}</p></div></div>
      <div class="prog" data-prog="${c.id}"><p class="small soft">${t('act.loading')}</p></div>
      <div class="row" style="margin-top:12px">
        <a class="btn small" href="#/curriculum/${c.grade}">${t('parent.lessons')}</a>
        <a class="btn small ghost" href="#/report/${c.id}">${t('parent.reportCard')}</a>
        <button class="btn small ghost" data-pin="${c.id}">${t('parent.resetPin')}</button>
        <button class="btn small ghost" data-code="${c.id}">${t('parent.linkCode')}</button>
        <button class="btn small ghost" data-del="${c.id}" style="color:var(--danger)">${t('del.child')}</button></div></article>`))}</div>`;

  main.querySelectorAll('[data-prog]').forEach(async (box) => {
    const p = await api('GET', `/api/users/${box.dataset.prog}/progress`).catch(() => null);
    const a = await api('GET', `/api/users/${box.dataset.prog}/attendance`).catch(() => null);
    const g = await api('GET', `/api/users/${box.dataset.prog}/group`).catch(() => null);
    const b = await api('GET', `/api/users/${box.dataset.prog}/board`).catch(() => null);
    box.innerHTML = (p ? badgeStrip(p, t) + progress(p) : '') + (a?.marks.length ? attendance(a.marks) : '') + (g?.groups.length ? groupTasks(g) : '') + boardBlock(b);
    wireBadges(box, t);
    if (b) wireBoard(box, box.dataset.prog, b);
  });
  main.querySelector('#add').onclick = () => addChild(ctx);
  main.querySelector('#link').onclick = () => linkChild(ctx);
  main.querySelectorAll('[data-pin]').forEach((b) => (b.onclick = () => resetPin(b.dataset.pin)));
  main.querySelectorAll('[data-del]').forEach((b) => (b.onclick = () => {
    const c = children.find((x) => x.id == b.dataset.del);
    if (!confirm(t('del.childConfirm', { name: c.name }))) return;
    busy(b, async () => { await api('POST', `/api/users/${c.id}/delete`, {}); toast(t('act.saved')); await ctx.refreshMe?.(); location.reload(); });
  }));
  main.querySelectorAll('[data-code]').forEach((b) => (b.onclick = () => showCode(children.find((c) => c.id == b.dataset.code))));
}

// Next lesson (tap opens its first page), seven day-dots and this week's numbers.
function progress(p) {
  const on = p.days.filter(Boolean).length;
  const next = p.next
    ? html`<a class="next" href="#/doc/${encodeURIComponent(p.next.docId)}/${p.next.fromPage}"><span class="small soft">${t('progress.next')}</span><b>${p.next.title}</b></a>`
    : html`<p class="small"><b>${t('progress.allDone')}</b></p>`;
  const started = p.done > 0 || on > 0;
  return html`${raw(next)}
    <div class="row" style="justify-content:space-between;margin-top:8px">
      <span class="dots" role="img" aria-label="${t('progress.days')}: ${on}/7">${p.days.map((d) => raw(html`<i class="${d ? 'on' : ''}"></i>`))}</span>
      <span class="small soft">${started ? t('progress.week', { done: p.doneThisWeek, pages: p.pagesThisWeek }) : t('progress.notStarted')}</span></div>`;
}

function addChild(ctx) {
  const p = openSheet(html`<h2>${t('parent.addChild')}</h2>
    <form id="f" style="margin-top:12px">
      <div class="field"><label for="cn">${t('child.name')}</label><input id="cn" name="name" required maxlength="60"></div>
      <div class="field"><label for="cg">${t('child.grade')}</label><select id="cg" name="grade">
        ${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].map((g) => raw(html`<option value="${g}">${t('grade.n', { n: g })}</option>`))}</select></div>
      <div class="field"><label for="cl">${t('child.lang')}</label><select id="cl" name="lang">
        ${['si', 'en', 'ta'].map((l) => raw(html`<option value="${l}" ${raw(l === lang ? 'selected' : '')}>${t(`lang.${l}`)}</option>`))}</select></div>
      <div class="field"><label for="cp">${t('child.pin')}</label><input id="cp" name="pin" inputmode="numeric" pattern="[0-9]{4,6}" maxlength="6" required autocomplete="off">
        <div class="hint">${t('child.pinHint')}</div></div>
      <p class="err" role="alert"></p>
      <button class="btn" style="width:100%">${t('parent.addChild')}</button></form>`);
  const f = p.querySelector('#f');
  f.onsubmit = (ev) => {
    ev.preventDefault();
    const d = formData(f);
    busy(ev.submitter, async () => {
      const r = await api('POST', '/api/children', { name: d.name, grade: Number(d.grade), lang: d.lang, pin: d.pin });
      showCard({ name: d.name, username: r.username, pin: d.pin, linkCode: r.linkCode }, ctx);
    }, f.querySelector('.err'));
  };
}

// Shown once after adding: the only time the PIN is on screen. Printable.
function showCard(c, ctx) {
  const p = openSheet(html`<h2>${t('child.added', { name: c.name })}</h2>
    <p class="soft">${t('child.onceNote')}</p>
    <div class="print-card stack">
      <div><div class="small soft">${t('child.username')}</div><div class="big">${c.username}</div></div>
      <div><div class="small soft">${t('child.pin')}</div><div class="big">${c.pin}</div></div>
      <div><div class="small soft">${t('child.linkCode')}</div><div class="big">${c.linkCode}</div>
        <div class="hint">${t('child.linkCodeHint')}</div></div></div>
    <div class="row no-print" style="margin-top:14px"><button class="btn" id="pr">${icon.print}${t('act.print')}</button>
      <button class="btn ghost" id="done">${t('act.done')}</button></div>`);
  p.querySelector('#pr').onclick = () => window.print();
  p.querySelector('#done').onclick = () => { closeSheet(); ctx.render(); };
}

function linkChild(ctx) {
  const p = openSheet(html`<h2>${t('parent.linkChild')}</h2><p class="soft">${t('parent.linkLead')}</p>
    <form id="f"><div class="field"><label for="lc">${t('child.linkCode')}</label>
      <input id="lc" name="code" required autocapitalize="characters" autocomplete="off" maxlength="12"></div>
      <p class="err" role="alert"></p><button class="btn" style="width:100%">${t('parent.linkChild')}</button></form>`);
  const f = p.querySelector('#f');
  f.onsubmit = (ev) => {
    ev.preventDefault();
    busy(ev.submitter, async () => {
      const r = await api('POST', '/api/children/link', { linkCode: f.code.value.trim().toUpperCase() });
      toast(t('parent.linked', { name: r.child.name }));
      closeSheet(); await ctx.refreshMe(); ctx.render();
    }, f.querySelector('.err'));
  };
}

function resetPin(id) {
  const p = openSheet(html`<h2>${t('parent.resetPin')}</h2>
    <form id="f"><div class="field"><label for="np">${t('child.newPin')}</label>
      <input id="np" inputmode="numeric" pattern="[0-9]{4,6}" maxlength="6" required autocomplete="off"></div>
      <p class="err" role="alert"></p><button class="btn" style="width:100%">${t('act.save')}</button></form>`);
  const f = p.querySelector('#f');
  f.onsubmit = (ev) => {
    ev.preventDefault();
    busy(ev.submitter, async () => {
      await api('POST', `/api/users/${id}/reset-secret`, { secret: f.np.value });
      toast(t('parent.pinChanged')); closeSheet();
    }, f.querySelector('.err'));
  };
}

function showCode(c) {
  const p = openSheet(html`<h2>${t('child.linkCode')}</h2><p class="soft">${t('child.linkCodeHint')}</p>
    <div class="print-card"><div class="big" id="code">${c.linkCode || '-'}</div></div>
    <div class="row" style="margin-top:14px"><button class="btn ghost" id="rot">${t('parent.newCode')}</button>
      <button class="btn" id="done">${t('act.done')}</button></div>`);
  p.querySelector('#done').onclick = closeSheet;
  p.querySelector('#rot').onclick = (ev) => busy(ev.target, async () => {
    const r = await api('POST', `/api/children/${c.id}/link-code/rotate`, {});
    c.linkCode = r.linkCode;
    p.querySelector('#code').textContent = r.linkCode;
  });
}

// Last 60 days of class attendance, as counts.
function attendance(marks) {
  const n = (s) => marks.filter((m) => m.status === s).length;
  return html`<p class="small soft" style="margin:6px 0 0">${t('progress.attendance', { present: n('present'), late: n('late'), absent: n('absent') })}</p>`;
}

// The child's group and its latest tasks; other children's names are not sent.
function groupTasks(g) {
  const open = g.tasks.filter((k) => k.status !== 'done').slice(0, 3);
  return html`<p class="small soft" style="margin:6px 0 0">${g.groups.map((x) => t('parent.groupLine', { n: x.num, cls: x.className, size: x.size })).join(' · ')}</p>
    ${open.map((k) => raw(html`<p class="small" style="margin:4px 0 0"><span class="chip">${t(`task.kind.${k.kind}`)}</span> ${k.title}${
      k.due ? ` · ${t('task.dueOn', { d: k.due })}` : ''}${k.status ? ` · ${t(`rec.${k.status}`)}` : ''}</p>`))}`;
}
