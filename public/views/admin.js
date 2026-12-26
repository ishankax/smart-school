// Platform admin: users (search, switch off, reset secret), orgs, platform settings, library uploads, audit log.
import { api } from '../api.js';
import { t } from '../i18n.js';
import { html, raw, busy, toast, errText, openSheet, closeSheet, formData } from '../ui.js';
import { drawSettings } from './settings.js';
import { readSchools } from '../school-import.js';
import { schoolsFile } from '../school-export.js';

const TABS = ['users', 'orgs', 'content', 'settings', 'library', 'payments', 'mail', 'security', 'audit'];
const when = (s) => (s ? new Date(s * 1000).toLocaleString() : '-');

export default async function admin(ctx) {
  const { main, args, isAdmin } = ctx;
  if (!isAdmin()) return (main.innerHTML = html`<div class="card empty">${t('err.forbidden')}</div>`);
  const tab = TABS.includes(args[0]) ? args[0] : 'users';
  main.innerHTML = html`<h1 style="margin:8px 0 12px">${t('nav.admin')}</h1>
    <div class="row" role="tablist" style="margin-bottom:14px">${TABS.map((k) =>
      raw(html`<a role="tab" class="btn small ${k === tab ? '' : 'ghost'}" aria-selected="${k === tab}" href="#/admin/${k}">${t(`admin.${k}`)}</a>`))}</div>
    <div id="pane"></div>`;
  await ({ users, orgs, content, settings, library, payments, mail, security, audit })[tab](main.querySelector('#pane'), ctx);
}

async function users(el) {
  el.innerHTML = html`<form class="card row" id="f" role="search"><input name="q" type="search" placeholder="${t('admin.searchUsers')}" style="flex:1">
    <button class="btn">${t('lib.search')}</button></form><div id="out"></div>`;
  const out = el.querySelector('#out');
  async function load(q = '') {
    const r = await api('GET', `/api/admin/users?q=${encodeURIComponent(q)}`);
    out.innerHTML = r.users.length ? html`<div class="card" style="overflow-x:auto"><table><thead><tr><th>${t('auth.name')}</th><th>${t('admin.login')}</th>
      <th>${t('admin.seen')}</th><th></th></tr></thead><tbody>${r.users.map((u) => raw(html`<tr>
      <td><b>${u.name}</b>${u.grade ? raw(html`<div class="small soft">${t('grade.n', { n: u.grade })}</div>`) : ''}
        ${u.disabled ? raw(html` <span class="chip warn">${t('admin.off')}</span>`) : ''}${u.isPlatformAdmin ? raw(html` <span class="chip">${t('role.platform_admin')}</span>`) : ''}</td>
      <td class="small">${u.username || u.phone || u.email || ''}</td><td class="small">${when(u.lastSeen)}</td>
      <td><div class="row"><button class="btn small ghost" data-dis="${u.id}" data-v="${u.disabled ? 0 : 1}">${t(u.disabled ? 'admin.turnOn' : 'admin.turnOff')}</button>
        <button class="btn small ghost" data-reset="${u.id}" data-pin="${u.secretKind === 'pin'}">${t('admin.resetSecret')}</button>
        <button class="btn small" data-edit="${u.id}">${t('admin.edit')}</button></div></td></tr>`))}</tbody></table></div>`
      : html`<p class="card empty">${t('admin.noUsers')}</p>`;
    out.querySelectorAll('[data-dis]').forEach((b) => (b.onclick = () => busy(b, async () => {
      await api('POST', `/api/admin/users/${b.dataset.dis}/disable`, { disabled: b.dataset.v === '1' });
      toast(t('act.saved')); load(q);
    })));
    out.querySelectorAll('[data-reset]').forEach((b) => (b.onclick = () => resetSecret(b.dataset.reset, b.dataset.pin === 'true')));
    out.querySelectorAll('[data-edit]').forEach((b) => (b.onclick = () => editUser(Number(b.dataset.edit), () => load(q))));
  }
  el.querySelector('#f').onsubmit = (ev) => { ev.preventDefault(); load(ev.target.q.value.trim()); };
  load();
}

const ROLES = ['student', 'parent', 'teacher', 'school_admin', 'principal', 'zonal_officer', 'reviewer'];

// Edit one person: name, grade and language, and every role they hold in any organisation.
async function editUser(id, reload) {
  const [d, o] = await Promise.all([api('GET', `/api/admin/users/${id}`), orgPage('')]);
  const u = d.user;
  const options = (list) => list.map((x) => html`<option value="${x.id}">${x.nameEn} (${x.id})</option>`).join('');
  const p = openSheet(html`<h2>${u.name}</h2>
    <form id="ed"><div class="field"><label for="ed-n">${t('auth.name')}</label><input id="ed-n" name="name" required maxlength="80" value="${u.name}"></div>
      <div class="row"><div class="field grow"><label for="ed-g">${t('admin.grade')}</label><select id="ed-g" name="grade"><option value="">-</option>
        ${Array.from({ length: 13 }, (_, i) => raw(html`<option value="${i + 1}" ${raw(u.grade === i + 1 ? 'selected' : '')}>${t('grade.n', { n: i + 1 })}</option>`))}</select></div>
      <div class="field grow"><label for="ed-l">${t('admin.lang')}</label><select id="ed-l" name="lang">${['si', 'en', 'ta'].map((l) =>
        raw(html`<option value="${l}" ${raw(u.lang === l ? 'selected' : '')}>${t(`lang.${l}`)}</option>`))}</select></div></div>
      <p class="err" role="alert"></p><button class="btn">${t('act.save')}</button></form>
    <h3 style="margin:18px 0 6px">${t('admin.roles')}</h3>
    <div class="list">${d.roles.length ? d.roles.map((r) => raw(html`<div class="row"><span class="grow"><b>${t(`role.${r.role}`)}</b> · ${r.orgName}
      ${r.status === 'pending' ? raw(html` <span class="chip warn">${t('admin.pending')}</span>`) : ''}</span>
      <button type="button" class="btn small ghost" data-rm="${r.orgId}|${r.role}">${t('admin.removeRole')}</button></div>`)) : raw(html`<p class="soft">${t('admin.noRoles')}</p>`)}</div>
    <input type="search" id="of" placeholder="${t('admin.searchOrgs')}" aria-label="${t('admin.searchOrgs')}" style="width:100%;margin-top:10px">
    <form id="add" class="row" style="margin-top:10px"><select name="org" required aria-label="${t('admin.org')}" class="grow">${raw(options(o.orgs))}</select>
      <select name="role" aria-label="${t('admin.role')}">${ROLES.map((r) => raw(html`<option value="${r}">${t(`role.${r}`)}</option>`))}</select>
      <button class="btn small">${t('admin.addRole')}</button></form>`);
  const again = () => { reload(); editUser(id, reload); };
  const ed = p.querySelector('#ed');
  ed.onsubmit = (ev) => { ev.preventDefault(); const f = formData(ed);
    busy(ev.submitter, async () => { await api('POST', `/api/admin/users/${id}/edit`, { name: f.name, grade: f.grade ? Number(f.grade) : null, lang: f.lang }); toast(t('act.saved')); again(); }, ed.querySelector('.err')); };
  const role = (b, orgId, r, remove) => busy(b, async () => { await api('POST', `/api/admin/users/${id}/role`, { orgId, role: r, remove }); toast(t('act.saved')); again(); });
  p.querySelectorAll('[data-rm]').forEach((b) => (b.onclick = () => { const [org, r] = b.dataset.rm.split('|'); role(b, Number(org), r, true); }));
  const add = p.querySelector('#add');
  let turn = 0;
  onType(p.querySelector('#of'), async (q) => { const mine = ++turn; const r = await orgPage(q); if (mine === turn) add.org.innerHTML = options(r.orgs); });
  add.onsubmit = (ev) => { ev.preventDefault(); role(ev.submitter, Number(add.org.value), add.role.value, false); };
}

function resetSecret(id, pin) {
  const p = openSheet(html`<h2>${t('admin.resetSecret')}</h2><form id="f"><div class="field">
    <label for="ns">${t(pin ? 'child.newPin' : 'auth.newPassword')}</label>
    <input id="ns" name="secret" type="text" autocomplete="off" required ${raw(pin ? 'inputmode="numeric" maxlength="6"' : 'minlength="8"')}></div>
    <p class="err" role="alert"></p><button class="btn" style="width:100%">${t('act.save')}</button></form>`);
  const f = p.querySelector('#f');
  f.onsubmit = (ev) => {
    ev.preventDefault();
    busy(ev.submitter, async () => {
      await api('POST', `/api/users/${id}/reset-secret`, { secret: formData(f).secret });
      toast(t('act.saved')); closeSheet();
    }, f.querySelector('.err'));
  };
}

const orgPage = (q, cursor) => api('GET', `/api/admin/orgs?limit=100&q=${encodeURIComponent(q)}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`);

// Runs `load(text)` shortly after typing stops.
function onType(input, load) {
  let timer;
  input.oninput = () => { clearTimeout(timer); timer = setTimeout(() => load(input.value.trim()).catch((e) => toast(errText(e))), 300); };
}

async function orgs(el) {
  el.innerHTML = html`<div class="row" style="margin-bottom:12px"><button class="btn" id="new">${t('admin.newSchool')}</button>
      <button class="btn ghost" id="import">${t('import.title')}</button>
      <button class="btn ghost" id="export">${t('export.title')}</button>
      <input id="find" type="search" class="grow" placeholder="${t('admin.searchOrgs')}" aria-label="${t('admin.searchOrgs')}"></div>
    <div class="card" style="overflow-x:auto"><table><thead><tr><th>#</th><th>${t('admin.org')}</th><th>${t('admin.type')}</th>
    <th>${t('admin.members')}</th><th>${t('admin.pending')}</th><th></th></tr></thead><tbody></tbody></table>
    <p class="soft" id="none" role="status" hidden>${t('admin.noOrgs')}</p></div><div style="margin-top:12px" hidden><button class="btn ghost" id="more">${t('admin.more')}</button></div>`;
  const body = el.querySelector('tbody'), more = el.querySelector('#more');
  let q = '', next = null, turn = 0;
  const shown = new Map();
  async function load(text, cursor) {
    q = text;
    const mine = ++turn;
    const r = await orgPage(q, cursor);
    if (mine !== turn) return; // a newer search has started
    if (!cursor) { shown.clear(); body.innerHTML = ''; }
    r.orgs.forEach((o) => shown.set(o.id, o));
    next = r.nextCursor;
    more.parentElement.hidden = !next;
    el.querySelector('#none').hidden = shown.size > 0;
    body.insertAdjacentHTML('beforeend', r.orgs.map((o) => html`<tr>
    <td>${o.id}</td><td><b>${o.nameSi || o.nameEn}</b>${o.nameSi ? raw(html`<div class="small soft">${o.nameEn}</div>`) : ''}</td>
    <td>${t(`org.${o.type}`)}${o.type === 'school' ? raw(html`<div class="small soft">${t(`org.${o.funding}`)}</div>`) : ''}</td>
    <td>${o.members}</td><td>${o.pending ? raw(html`<span class="chip warn">${o.pending}</span>`) : 0}</td>
    <td>${o.type === 'platform' ? '' : raw(html`<div class="row"><button class="btn small ghost" data-people="${o.id}" aria-label="${t('admin.people')}: ${o.nameEn}">${t('admin.people')}</button>
      <button class="btn small" data-org="${o.id}" aria-label="${t('admin.edit')}: ${o.nameEn}">${t('admin.edit')}</button></div>`)}</td></tr>`).join(''));
  }
  const reload = () => load(q);
  el.querySelector('#new').onclick = () => schoolSheet(null, reload);
  el.querySelector('#import').onclick = () => importSheet(reload);
  const out = el.querySelector('#export');
  out.onclick = () => busy(out, async () => {
    const all = [];
    let cursor;
    do {
      const r = await orgPage('', cursor);
      all.push(...r.orgs.filter((o) => o.type === 'school'));
      cursor = r.nextCursor;
    } while (cursor);
    if (!all.length) return toast(t('admin.noOrgs'));
    const a = document.createElement('a'), d = new Date();
    a.href = URL.createObjectURL(await schoolsFile(all));
    a.download = `schools-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.xlsx`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    toast(t('export.done', { n: all.length }));
  });
  onType(el.querySelector('#find'), load);
  more.onclick = () => busy(more, () => load(q, next));
  body.onclick = (ev) => {
    const b = ev.target.closest('[data-org],[data-people]');
    if (!b) return;
    const o = shown.get(Number(b.dataset.org || b.dataset.people));
    if (b.dataset.org) schoolSheet(o, reload); else busy(b, () => people(o, reload));
  };
  await load('');
}

// Register many schools from a spreadsheet: read the file, show what would happen, save only when asked.
function importSheet(reload) {
  const p = openSheet(html`<h2>${t('import.title')}</h2><p class="soft">${t('import.lead')}</p>
    <p><a href="/school-import.xlsx" download>${t('import.template')}</a></p>
    <div class="field"><label for="sf">${t('import.file')}</label><input id="sf" type="file" accept=".xlsx,.csv"></div>
    <p class="err" role="alert"></p><div id="plan" role="status"></div><div id="past"></div>`);
  const file = p.querySelector('#sf'), err = p.querySelector('.err'), plan = p.querySelector('#plan');
  // In parts of 1000, the most the server takes (few requests, because writes are limited per minute); `each` gets the answer and where the part starts.
  const send = async (schools, check, each) => {
    let id;
    for (let i = 0; i < schools.length; i += 1000) {
      const r = await api('POST', '/api/admin/orgs/import', { schools: schools.slice(i, i + 1000), check, import: id });
      id = r.import;
      each(r, i);
    }
  };
  const past = async () => {
    const { imports } = await api('GET', '/api/admin/orgs/imports');
    const box = p.querySelector('#past');
    box.innerHTML = imports.length ? html`<h3 style="margin-top:18px">${t('import.past')}</h3>${imports.map((x) => raw(html`<div class="row" style="justify-content:space-between;margin-top:8px">
      <span>${when(x.at)}<br><span class="small soft">${t('import.count', { n: x.schools })}${x.unused < x.schools ? ` ${t('import.used', { n: x.schools - x.unused })}` : ''}</span></span>
      ${x.unused ? raw(html`<button class="btn small ghost" data-undo="${x.id}">${t('import.undo')}</button>`) : ''}</div>`))}` : '';
    box.querySelectorAll('[data-undo]').forEach((b) => {
      const x = imports.find((i) => i.id === b.dataset.undo);
      b.onclick = () => confirm(t('import.undoConfirm', { n: x.unused, date: when(x.at) })) && busy(b, async () => {
        const r = await api('POST', `/api/admin/orgs/imports/${x.id}/undo`);
        toast(`${t('import.undone', { n: r.removed })}${r.kept ? ` ${t('import.used', { n: r.kept })}` : ''}`);
        plan.innerHTML = ''; // the check of a chosen file is out of date now
        file.value = '';
        await Promise.all([past(), reload()]);
      }, err);
    });
  };
  past().catch((e) => { err.textContent = errText(e); });
  const lines = (title, list, line) => (list.length ? raw(html`<details><summary>${title}</summary><ul class="small" style="max-height:180px;overflow:auto">${list.slice(0, 200).map((x) =>
    raw(html`<li>${t('import.row', { n: x.n })}: ${line(x)}</li>`))}${list.length > 200 ? raw(html`<li>+ ${list.length - 200}</li>`) : ''}</ul></details>`) : '');
  file.onchange = () => busy(file, async () => {
    plan.innerHTML = '';
    if (!file.files[0]) return;
    let read;
    try { read = await readSchools(file.files[0]); } catch (e) { throw e.message.startsWith('import.') ? { message: t(e.message) } : e; }
    const fresh = new Set();
    await send(read.schools, true, (r, at) => r.new.forEach((i) => fresh.add(at + i)));
    const add = read.schools.filter((_, i) => fresh.has(i));
    const skip = [...read.schools.filter((_, i) => !fresh.has(i)), ...read.twins].sort((a, b) => a.n - b.n);
    const gov = add.filter((x) => x.funding === 'government').length;
    plan.innerHTML = html`<p><b>${t('import.new', { n: add.length })}</b> ${t('org.government')}: ${gov}. ${t('org.private')}: ${add.length - gov}.</p>
      ${lines(t('import.see'), add, (x) => `${x.nameEn}${x.nameSi ? ` / ${x.nameSi}` : ''}`)}
      ${lines(t('import.skipped', { n: skip.length }), skip, (x) => x.nameEn)}
      ${lines(t('import.bad', { n: read.bad.length }), read.bad, (x) => `${x.nameEn ? `${x.nameEn}: ` : ''}${t(`import.why.${x.why}`)}`)}
      ${add.length ? raw(html`<button class="btn" id="go" style="width:100%;margin-top:12px">${t('import.go', { n: add.length })}</button>`) : ''}`;
    if (!add.length) return;
    const go = plan.querySelector('#go');
    go.onclick = () => busy(go, async () => {
      file.disabled = true;
      let done = 0;
      try {
        await send(add, false, (r) => { done += r.added; go.textContent = `${done} / ${add.length}`; });
      } catch (e) {
        plan.innerHTML = '';
        file.value = '';
        throw { message: `${errText(e)} ${t('import.partly', { n: done })}` };
      } finally { file.disabled = false; reload(); past().catch(() => {}); }
      closeSheet();
      toast(t('import.done', { n: done }));
    }, err);
  }, err);
}

// Register a school (no `o`), or rename, correct or remove an existing school or class.
function schoolSheet(o, reload) {
  const p = openSheet(html`<h2>${o ? o.nameEn : t('admin.newSchool')}</h2><p class="soft">${o ? '' : t('admin.newSchoolLead')}</p>
    <form id="f"><div class="field"><label for="ne">${t('org.nameEn')}</label><input id="ne" name="nameEn" required maxlength="120" value="${o?.nameEn || ''}"></div>
      <div class="field"><label for="ns">${t('org.nameSi')}</label><input id="ns" name="nameSi" maxlength="120" value="${o?.nameSi || ''}"></div>
      <div class="field"><label for="fu">${t('org.funding')}</label><select id="fu" name="funding">${['government', 'private'].map((k) =>
        raw(html`<option value="${k}" ${raw(o?.funding === k ? 'selected' : '')}>${t(`org.${k}`)}</option>`))}</select></div>
      <p class="err" role="alert"></p><button class="btn" style="width:100%">${t(o ? 'act.save' : 'admin.newSchool')}</button>
      ${o ? raw(html`<button type="button" class="btn ghost" id="rm" style="width:100%;margin-top:10px">${t('admin.removeOrg')}</button>
        <p class="hint">${t('admin.removeOrgHint')}</p>`) : ''}</form>`);
  const f = p.querySelector('#f');
  const err = f.querySelector('.err');
  const done = async () => { toast(t('act.saved')); closeSheet(); await reload(); };
  f.onsubmit = (ev) => {
    ev.preventDefault();
    const d = formData(f);
    busy(ev.submitter, async () => {
      if (!o || o.type === 'school') {
        const same = await api('GET', `/api/admin/orgs?name=${encodeURIComponent(d.nameEn)}`);
        const twin = same.orgs.find((x) => x.id !== o?.id && x.type === 'school');
        if (twin && !confirm(t('admin.sameName', { id: twin.id }))) return;
      }
      await api('POST', o ? `/api/admin/orgs/${o.id}/edit` : '/api/orgs', o ? d : { type: 'school', ...d });
      await done();
    }, err);
  };
  if (o) p.querySelector('#rm').onclick = (ev) => {
    if (!confirm(t('admin.removeOrgConfirm', { name: o.nameEn }))) return;
    busy(ev.currentTarget, async () => { await api('POST', `/api/admin/orgs/${o.id}/remove`, {}); await done(); }, err);
  };
}

// Everyone in a school or class: approve who is waiting, or take someone out.
async function people(o, reload) {
  const { members } = await api('GET', `/api/orgs/${o.id}/members`);
  members.sort((a, b) => (b.status === 'pending') - (a.status === 'pending'));
  const p = openSheet(html`<h2>${o.nameEn}</h2><div class="list">${members.length ? members.map((m) => raw(html`<div class="row">
      <span class="grow"><b>${m.name}</b> · ${t(`role.${m.role}`)}${m.status === 'pending' ? raw(html` <span class="chip warn">${t('admin.pending')}</span>`) : ''}</span>
      ${m.status === 'pending' ? raw(html`<button class="btn small" data-ok="${m.id}">${t('act.approve')}</button><button class="btn small ghost" data-no="${m.id}">${t('act.reject')}</button>`)
        : raw(html`<button class="btn small ghost" data-out="${m.id}">${t('admin.removeRole')}</button>`)}</div>`)) : raw(html`<p class="soft">${t('admin.noPeople')}</p>`)}</div>`);
  const act = (attr, run) => p.querySelectorAll(`[data-${attr}]`).forEach((b) => (b.onclick = () => {
    const m = members.find((x) => x.id === Number(b.dataset[attr]));
    if (attr === 'out' && !confirm(t('admin.removePerson', { name: m.name, org: o.nameEn }))) return;
    busy(b, async () => { await run(m); toast(t('act.saved')); reload(); await people(o, reload); });
  }));
  act('ok', (m) => api('POST', `/api/memberships/${m.id}/approve`, {}));
  act('no', (m) => api('POST', `/api/memberships/${m.id}/reject`, {}));
  act('out', (m) => api('POST', `/api/admin/users/${m.userId}/role`, { orgId: o.id, role: m.role, remove: true }));
}

async function settings(el, ctx) {
  el.innerHTML = html`<div class="card"><h2>${t('admin.platformSettings')}</h2><p class="hint">${t('admin.platformSettingsHint')}</p><div id="s"></div></div>`;
  await drawSettings(el.querySelector('#s'), 1, ctx.refreshMe);
}

async function library(el) {
  el.innerHTML = html`<form class="card" id="up"><h2>${t('admin.upload')}</h2>
    <div class="grid" style="margin-top:10px">
      <div class="field"><label for="uf">${t('admin.pdf')}</label><input id="uf" name="file" type="file" accept="application/pdf" required></div>
      <div class="field"><label for="ut">${t('admin.docTitle')}</label><input id="ut" name="title" maxlength="200"></div>
      <div class="field"><label for="uk">${t('lib.kind')}</label><select id="uk" name="kind">${['notice', 'circular', 'past_paper', 'model_paper', 'guide', 'textbook', 'syllabus', 'reform'].map((k) =>
        raw(html`<option value="${k}">${t(`kind.${k}`)}</option>`))}</select></div>
      <div class="field"><label for="ug">${t('lib.grade')}</label><select id="ug" name="grade"><option value="0">${t('lib.allGrades')}</option>
        ${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].map((g) => raw(html`<option value="${g}">${t('grade.n', { n: g })}</option>`))}</select></div>
      <div class="field"><label for="ul">${t('lib.lang')}</label><select id="ul" name="lang">${['si', 'en', 'ta'].map((l) => raw(html`<option value="${l}">${t(`lang.${l}`)}</option>`))}</select></div>
      <div class="field"><label for="uo">${t('admin.forOrg')}</label><input id="uo" name="orgId" inputmode="numeric" value="1"></div></div>
    <p class="hint">${t('admin.uploadHint')}</p><p class="err" role="alert"></p><button class="btn">${t('admin.uploadGo')}</button></form>
    <div class="sec"><h2>${t('admin.processing')}</h2></div><div id="docs"></div>`;
  const docs = el.querySelector('#docs');
  async function load() {
    const r = await api('GET', '/api/admin/documents');
    docs.innerHTML = r.documents.length ? html`<div class="card list">${r.documents.map((d) => raw(html`<div><div class="grow">
      <a href="#/doc/${d.id}/1"><b>${d.title}</b></a><div class="small soft">${t(`kind.${d.kind}`)} · ${t('lib.pages', { n: d.pages })} · ${d.uploadedBy || ''} · ${when(d.createdAt)}</div></div>
      <span class="chip ${d.status === 'ready' ? 'ok' : 'warn'}">${t(`status.${d.status}`)}</span></div>`))}</div>`
      : html`<p class="card empty">${t('admin.noUploads')}</p>`;
  }
  const f = el.querySelector('#up');
  f.onsubmit = (ev) => {
    ev.preventDefault();
    busy(ev.submitter, async () => {
      const r = await api('POST', '/api/library', new FormData(f));
      toast(t('admin.uploaded', { pages: r.pages })); f.reset(); load();
    }, f.querySelector('.err'));
  };
  load();
}

// Bank slips waiting for a decision, access key batches, and plan prices.
async function payments(el) {
  const d = await api('GET', '/api/admin/payments');
  const lkr = (n) => `Rs. ${Number(n).toLocaleString('en-LK')}`;
  el.innerHTML = html`<div class="sec"><h2>${t('pay.admin.pending')}</h2></div>
    ${d.pending.length ? raw(html`<div class="card" style="overflow-x:auto"><table><thead><tr><th>${t('admin.when')}</th><th>${t('pay.admin.buyer')}</th>
      <th>${t('pay.for')}</th><th>${t('pay.plan')}</th><th>${t('pay.admin.amount')}</th><th></th></tr></thead><tbody>${d.pending.map((o) => raw(html`<tr>
      <td>${when(o.createdAt)}</td><td>${o.buyer}</td><td>${o.child || '-'}</td><td>${o.product}${o.note ? raw(html`<div class="small soft">${o.note}</div>`) : ''}</td><td>${lkr(o.amountLkr)}</td>
      <td><div class="row"><a class="btn small ghost" target="_blank" rel="noopener" href="/api/admin/payments/${o.id}/slip">${t('pay.admin.slip')}</a>
        <button class="btn small" data-ok="${o.id}">${t('pay.admin.approve')}</button>
        <button class="btn small ghost" data-no="${o.id}">${t('pay.admin.reject')}</button></div></td></tr>`))}</tbody></table></div>`)
      : raw(html`<div class="card empty">${t('pay.admin.none')}</div>`)}
    <div class="sec"><h2>${t('pay.admin.keys')}</h2></div>
    <form class="card row" id="keys"><select name="productId" aria-label="${t('pay.plan')}">${d.products.map((p) => raw(html`<option value="${p.id}">${p.nameEn}</option>`))}</select>
      <input name="count" type="number" min="1" max="200" value="10" style="width:90px" aria-label="${t('pay.admin.count')}">
      <button class="btn">${t('pay.admin.make')}</button></form>
    <div id="codes"></div>
    ${d.keys.length ? raw(html`<div class="card small">${d.keys.map((k) => raw(html`<div>${k.batch}: ${t('pay.admin.used', { used: k.used, made: k.made })}</div>`))}</div>`) : ''}
    <div class="sec"><h2>${t('pay.admin.plans')}</h2></div>
    <div class="card">${d.products.map((p) => raw(html`<form class="row" data-plan="${p.id}" style="padding:4px 0">
      <b class="grow">${p.nameEn} (${t('pay.days', { n: p.days })})</b>
      <input name="price" type="number" min="0" max="1000000" value="${p.priceLkr}" style="width:110px" aria-label="${t('pay.admin.amount')}">
      <label class="row small"><input type="checkbox" name="active" ${p.active ? 'checked' : ''}>${t('pay.admin.active')}</label>
      <button class="btn small ghost">${t('pay.admin.save')}</button></form>`))}</div>`;
  const decide = (id, ok) => async (ev) => {
    const note = ok ? '' : prompt(t('pay.admin.why')) ?? null;
    if (note === null) return;
    await busy(ev.currentTarget, async () => {
      await api('POST', `/api/admin/payments/${id}/${ok ? 'approve' : 'reject'}`, { note });
      toast(t(ok ? 'pay.admin.approved' : 'pay.admin.rejected'));
      payments(el);
    });
  };
  el.querySelectorAll('[data-ok]').forEach((b) => (b.onclick = decide(b.dataset.ok, true)));
  el.querySelectorAll('[data-no]').forEach((b) => (b.onclick = decide(b.dataset.no, false)));
  const kf = el.querySelector('#keys');
  kf.onsubmit = (ev) => {
    ev.preventDefault();
    busy(kf.querySelector('button'), async () => {
      const r = await api('POST', '/api/admin/keys', { productId: Number(kf.productId.value), count: Number(kf.count.value) });
      el.querySelector('#codes').innerHTML = html`<div class="card"><p class="small">${t('pay.admin.once')}</p>
        <textarea readonly rows="6" style="width:100%;font-family:monospace">${r.codes.join('\n')}</textarea></div>`;
    });
  };
  el.querySelectorAll('[data-plan]').forEach((f) => (f.onsubmit = (ev) => {
    ev.preventDefault();
    busy(f.querySelector('button'), async () => {
      await api('POST', `/api/admin/products/${f.dataset.plan}`, { priceLkr: Number(f.price.value), active: f.active.checked });
      toast(t('pay.admin.saved'));
    });
  }));
}

// Lessons, videos and practice questions per grade and language; paste YouTube links after uploading videos.
async function content(el) {
  const r = await api('GET', '/api/admin/content');
  const q = Object.fromEntries(r.questions.map((x) => [`${x.grade}-${x.lang}`, x]));
  el.innerHTML = html`<div class="card" style="overflow-x:auto"><div class="row" style="justify-content:space-between"><h2>${t('admin.coverage')}</h2>
      <a class="btn small" href="#/review">${t('nav.review')}</a></div>
    <table><thead><tr><th>${t('review.grade')}</th><th>${t('review.lang')}</th><th>${t('admin.units')}</th><th>${t('admin.withLesson')}</th>
      <th>${t('admin.approvedL')}</th><th>${t('admin.videos')}</th><th>${t('admin.questions')}</th><th>${t('admin.approvedQ')}</th></tr></thead>
    <tbody>${r.units.map((x) => { const y = q[`${x.grade}-${x.lang}`] || {}; return raw(html`<tr><td>${x.grade}</td><td>${t(`lang.${x.lang}`)}</td>
      <td>${x.units}</td><td>${x.withLesson}</td><td>${x.approved}</td><td>${x.videos}</td><td>${y.questions || 0}</td><td>${y.approved || 0}</td></tr>`); })}</tbody></table></div>
    <form class="card" id="vf" style="margin-top:14px"><h2>${t('admin.videoLinks')}</h2><p class="small soft">${t('admin.videoHint')}</p>
      <div class="field"><label for="vt">${t('admin.videoLines')}</label><textarea id="vt" name="text" rows="8" required placeholder="g1-mathematics-si-2026-u1,intro,si,https://youtu.be/..."></textarea></div>
      <p class="err" role="alert"></p><button class="btn">${t('act.save')}</button></form>`;
  const f = el.querySelector('#vf');
  f.onsubmit = (ev) => {
    ev.preventDefault();
    busy(ev.submitter, async () => {
      const x = await api('POST', '/api/admin/videos', { text: f.text.value });
      toast(t('admin.videosSet', { n: x.set, bad: x.bad.length ? x.bad.join(', ') : '-' }));
      if (!x.bad.length) f.reset();
    }, f.querySelector('.err'));
  };
}

async function audit(el) {
  let before = '';
  el.innerHTML = html`<div class="card" style="overflow-x:auto"><table><thead><tr><th>${t('admin.when')}</th><th>${t('admin.who')}</th>
    <th>${t('admin.action')}</th><th>${t('admin.target')}</th></tr></thead><tbody id="rows"></tbody></table>
    <button class="btn ghost small" id="more" style="margin-top:10px">${t('admin.more')}</button></div>`;
  const rows = el.querySelector('#rows');
  async function load() {
    const r = await api('GET', `/api/admin/audit${before ? `?before=${before}` : ''}`);
    rows.insertAdjacentHTML('beforeend', r.entries.map((a) => html`<tr><td class="small">${when(a.at)}</td><td>${a.actorName || '-'}</td>
      <td><code>${a.action}</code></td><td class="small">${a.target || ''}<div class="soft">${a.detail && a.detail !== '{}' ? a.detail : ''}</div></td></tr>`).join(''));
    before = r.entries.at(-1)?.id || before;
    el.querySelector('#more').hidden = r.entries.length < 100;
  }
  el.querySelector('#more').onclick = load;
  load();
}

// Email log (GET /api/admin/notify-log): kind and result filters, newest first. Message text is never stored.
async function mail(el) {
  el.innerHTML = html`<div class="card"><h2>${t('admin.mail.title')}</h2><p class="small soft">${t('admin.mail.lead')}</p>
    <div class="row"><select id="mk" style="width:auto"><option value="">${t('admin.mail.kind')}</option></select>
      <select id="mr" style="width:auto"><option value="">${t('admin.mail.result')}</option>${['sent', 'failed', 'no_email', 'limited', 'test_address', 'switched_off', 'no_template'].map((r) =>
        raw(html`<option>${r}</option>`))}</select></div><div id="ml" style="margin-top:10px"></div></div>`;
  const draw = async () => {
    const q = new URLSearchParams({ kind: el.querySelector('#mk').value, result: el.querySelector('#mr').value });
    const r = await api('GET', `/api/admin/notify-log?${q}`);
    const rows = r.items || r.log || [];
    const kinds = el.querySelector('#mk');
    if (kinds.options.length === 1) [...new Set(rows.map((x) => x.kind))].sort().forEach((k) => kinds.add(new Option(k, k)));
    el.querySelector('#ml').innerHTML = rows.length ? html`<div style="overflow-x:auto"><table class="table"><thead><tr><th>${t('admin.mail.at')}</th><th>${t('admin.mail.kind')}</th>
      <th>${t('admin.mail.result')}</th><th>${t('admin.mail.user')}</th></tr></thead><tbody>${rows.map((x) => raw(html`<tr><td>${new Date(x.at * 1000).toLocaleString()}</td>
      <td>${x.kind}</td><td><span class="chip ${x.result === 'sent' ? '' : 'warn'}">${x.result}</span>${x.error ? raw(html` <span class="small soft">${x.error}</span>`) : ''}</td>
      <td>${x.user_id ?? x.userId ?? ''}</td></tr>`))}</tbody></table></div>` : html`<p class="soft">${t('admin.mail.none')}</p>`;
  };
  el.querySelectorAll('select').forEach((s) => (s.onchange = draw));
  await draw();
}

// Security settings and recent security events (sign-in failures, lockouts) from the audit log.
async function security(el, ctx) {
  el.innerHTML = html`<div class="card"><h2>${t('admin.security')}</h2><div id="sec-set"></div></div><div class="card"><h2>${t('admin.audit')}</h2><div id="sec-ev"></div></div>`;
  await drawSettings(el.querySelector('#sec-set'), 1, ctx.refreshMe, 'security');
  const r = await api('GET', '/api/admin/audit?action=security').catch(() => ({ items: [] }));
  const rows = (r.items || r.audit || []).filter((x) => String(x.action || '').startsWith('security.')).slice(0, 100);
  el.querySelector('#sec-ev').innerHTML = rows.length ? html`<ul class="list">${rows.map((x) => raw(html`<li><span class="chip">${x.action}</span> ${x.target || ''}
    <span class="small soft">${new Date((x.at || x.created_at) * 1000).toLocaleString()}</span></li>`))}</ul>` : html`<p class="soft">-</p>`;
}
