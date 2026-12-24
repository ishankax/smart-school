// My account, plus the settings form (drawn from the registry) for orgs I run. Admin reuses drawSettings.
import { api } from '../api.js';
import { t, lang } from '../i18n.js';
import { html, raw, initials, toast, busy, formData, face, PICS } from '../ui.js';
import { prefs, applyLook, sfx, tour, TEXT_SIZES, BACKGROUNDS } from '../fun.js';

const AVATARS = ['elephant', 'leopard', 'peacock', 'buffalo', 'cow', 'goat', 'dog', 'cat', 'monkey', 'junglefowl'];
const THEMES = { clay: '#4f46e5', storybook: '#c2410c', calm: '#0e7c86', night: '#334155', ocean: '#0369a1', jungle: '#15803d', sunset: '#c2410c' };

export default async function settings({ main, state, refreshMe, go }) {
  const u = state.me.user;
  const run = state.me.memberships.filter((m) => m.status === 'active' && m.role === 'school_admin');
  main.innerHTML = html`<h1 style="margin:8px 0 14px">${t('nav.me')}</h1>
    <div class="card row"><span class="avatar">${face(u)}</span>
      <div class="grow"><h2>${u.name}</h2><p class="small soft" style="margin:0">${u.username || u.phone || u.email || ''}</p></div>
      <button class="btn ghost" id="out">${t('switch.logout')}</button></div>
    <section class="card" id="look"><h2>${t('look.title')}</h2>
      <p class="small soft" style="margin:4px 0 0">${t('look.avatar')}</p>
      <div class="look-grid">${['', ...AVATARS].map((a) => raw(html`<button type="button" data-avatar="${a}" aria-pressed="${(u.avatar || '') === a}"
        aria-label="${a ? t(`look.animal.${a}`) : t('look.letters')}">${a ? raw(html`<img src="${PICS}animals/${a}.jpg?v=2" alt="" loading="lazy">`) : initials(u.name)}</button>`))}</div>
      <p class="small soft" style="margin:0">${t('look.theme')}</p>
      <div class="theme-pick" style="margin-top:8px"><button type="button" data-theme="" aria-pressed="${!u.theme}" style="background:#64748b">${t('look.default')}</button>
        ${Object.entries(THEMES).map(([k, c]) => raw(html`<button type="button" data-theme="${k}" aria-pressed="${u.theme === k}" style="background:${c}">${t(`opt.ui.theme.child.${k}`)}</button>`))}</div>
      <p class="small soft" style="margin:14px 0 0">${t('look.bg')}</p>
      <div class="look-grid bg-grid">${BACKGROUNDS.map((b) => raw(html`<button type="button" data-bg="${b}" aria-pressed="${(prefs.get('bg') || state.settings['ui.background'] || 'none') === b}"
        aria-label="${t(`opt.ui.background.${b}`)}">${b === 'none' ? t('look.noBg') : raw(html`<img src="${PICS}${b}.jpg?v=2" alt="" loading="lazy">`)}</button>`))}</div>
      <p class="small soft" style="margin:0">${t('look.textSize')}</p>
      <div class="seg" role="group" aria-label="${t('look.textSize')}" style="margin-top:8px">${Object.keys(TEXT_SIZES).map((k) => raw(html`<button type="button" data-size="${k}"
        aria-pressed="${(prefs.get('textSize') || state.settings['ui.textSize'] || 'm') === k}" style="font-size:${12 + Object.keys(TEXT_SIZES).indexOf(k) * 3}px">${t(`opt.ui.textSize.${k}`)}</button>`))}</div>
      ${state.settings['ui.sounds'] === false ? '' : raw(html`<div class="row" style="margin-top:14px">
        <label class="row grow" style="margin:0"><input class="switch" type="checkbox" role="switch" id="snd" ${raw(prefs.get('sound') === 'off' ? '' : 'checked')}>${t('look.sound')}</label>
        <label class="row grow" style="margin:0"><input class="switch" type="checkbox" role="switch" id="vib" ${raw(prefs.get('vibrate') === 'off' ? '' : 'checked')}>${t('look.vibrate')}</label></div>`)}
      <button type="button" class="btn ghost" id="tour-again" style="margin-top:12px">${t('tour.again')}</button></section>
    <div class="card"><h2>${t('me.roles')}</h2><div class="row" style="margin-top:8px">${state.me.memberships.map((m) =>
      raw(html`<span class="chip ${m.status === 'pending' ? 'warn' : ''}">${t(`role.${m.role}`)} · ${m.orgName}</span>`))}</div></div>
    ${raw(u.secret_kind === 'password' ? html`<form class="card" id="contact" novalidate><h2>${t('me.contact')}</h2>
      <p class="small soft">${t('me.contactHint')}</p>
      <div class="field"><label for="c-ph">${t('auth.phone')}</label><input id="c-ph" name="phone" type="tel" autocomplete="tel" value="${u.phone || ''}"></div>
      <div class="field"><label for="c-em">${t('auth.email')}</label><input id="c-em" name="email" type="email" autocomplete="email" autocapitalize="off" value="${u.email || ''}"></div>
      <div class="field"><label for="c-pw">${t('me.password')}</label><input id="c-pw" name="password" type="password" autocomplete="current-password" required></div>
      <p class="err" id="c-err" role="alert"></p><button class="btn">${t('act.save')}</button></form>` : '')}
    ${raw(u.secret_kind === 'password' && !state.me.viewAs ? html`<section class="card" id="mails"><h2>${t('notify.title')}</h2>
      <p class="small soft">${t('notify.lead')}</p><div id="mail-list"></div></section>` : '')}
    ${raw(u.secret_kind === 'password' && !state.me.viewAs ? html`<form class="card" id="del" novalidate><h2>${t('del.title')}</h2>
      <p class="small soft">${t('del.lead')}</p>
      <div class="field"><label for="d-pw">${t('del.password')}</label><input id="d-pw" name="password" type="password" autocomplete="current-password" required></div>
      <p class="err" id="d-err" role="alert"></p><button class="btn danger">${t('del.go')}</button></form>` : '')}
    ${run.map((m) => raw(html`<section class="card"><h2>${t('me.orgSettings', { org: m.orgName })}</h2><div data-org="${m.orgId}"></div></section>`))}`;
  const save = (b, body) => busy(b, async () => {
    await api('POST', '/api/me/look', { avatar: u.avatar || '', theme: u.theme || '', ...body });
    await refreshMe(); toast(t('act.saved')); settings({ main, state, refreshMe, go });
  });
  main.querySelectorAll('[data-avatar]').forEach((b) => (b.onclick = () => save(b, { avatar: b.dataset.avatar })));
  main.querySelectorAll('[data-theme]').forEach((b) => (b.onclick = () => save(b, { theme: b.dataset.theme })));
  // Device-only choices: no server call, applied at once.
  const redraw = () => { applyLook(state.settings); settings({ main, state, refreshMe, go }); };
  main.querySelectorAll('[data-bg]').forEach((b) => (b.onclick = () => { prefs.set('bg', b.dataset.bg); redraw(); }));
  main.querySelectorAll('[data-size]').forEach((b) => (b.onclick = () => { prefs.set('textSize', b.dataset.size); redraw(); }));
  const sw = (id, k) => { const el = main.querySelector(id); if (el) el.onchange = () => { prefs.set(k, el.checked ? null : 'off'); if (el.checked) sfx('good'); }; };
  sw('#snd', 'sound'); sw('#vib', 'vibrate');
  main.querySelector('#tour-again').onclick = () => { go('#/'); setTimeout(() => tour(u.id, true), 600); };
  const cf = main.querySelector('#contact');
  if (cf) cf.onsubmit = (ev) => {
    ev.preventDefault();
    const d = formData(cf);
    busy(ev.submitter, async () => {
      await api('POST', '/api/me/contact', { phone: d.phone.trim(), email: d.email.trim(), password: d.password });
      await refreshMe(); toast(t('act.saved')); settings({ main, state, refreshMe, go });
    }, main.querySelector('#c-err'));
  };
  // Emails that can be switched off (the rest always go); the list comes from the API.
  const ml = main.querySelector('#mail-list');
  if (ml) api('GET', '/api/me/notifications').then((r) => {
    ml.innerHTML = r.hasEmail ? r.items.map((i) => html`<label class="row" style="margin:10px 0 0;flex-wrap:nowrap"><input class="switch" type="checkbox" role="switch"
      data-kind="${i.kind}" ${raw(i.on ? 'checked' : '')} style="flex:none"><span class="grow">${t(`notify.${i.kind}`)}</span></label>`).join('') : html`<p class="small">${t('notify.noEmail')}</p>`;
    ml.querySelectorAll('[data-kind]').forEach((el) => (el.onchange = () => api('PUT', '/api/me/notifications', { [el.dataset.kind]: el.checked })
      .then(() => toast(t('act.saved'))).catch(() => { el.checked = !el.checked; })));
  }).catch(() => main.querySelector('#mails')?.remove());
  const df = main.querySelector('#del');
  if (df) df.onsubmit = (ev) => {
    ev.preventDefault();
    if (!confirm(t('del.lead'))) return;
    busy(ev.submitter, async () => {
      await api('POST', '/api/me/delete', { password: formData(df).password });
      toast(t('del.done')); await refreshMe(); go('#/login');
    }, main.querySelector('#d-err'));
  };
  main.querySelector('#out').onclick = async () => { await api('POST', '/api/auth/logout', {}).catch(() => {}); await refreshMe(); go('#/login'); };
  for (const el of main.querySelectorAll('[data-org]')) drawSettings(el, Number(el.dataset.org), refreshMe);
}

export async function drawSettings(el, org, onChange, only) {
  const r = await api('GET', `/api/orgs/${org}/settings`);
  const here = new Set(r.overriddenHere);
  const label = (d) => (lang === 'si' ? d.labelSi : d.labelEn);
  const help = (d) => (lang === 'si' ? d.helpSi : d.helpEn);
  const optLabel = (d, o) => {
    const k = `opt.${d.key}.${o}`;
    const s = t(k);
    return s === k ? (typeof o === 'number' ? t('grade.n', { n: o }) : t(`lang.${o}`) !== `lang.${o}` ? t(`lang.${o}`) : String(o)) : s;
  };
  // `only`: one group (e.g. the admin Security tab). Otherwise a search box and group buttons over all settings.
  if (only) r.registry = r.registry.filter((d) => d.group === only);
  const groups = [...new Set(r.registry.map((d) => d.group))];
  const head = only ? '' : html`<div class="row" style="margin-bottom:6px"><input id="sf-${org}" type="search" placeholder="${t('set.search')}" style="flex:1;min-width:200px">
    <span class="small soft">${t('set.count', { n: r.registry.length })}</span></div>
    <div class="row" role="group" style="gap:6px">${['', ...groups].map((g) => raw(html`<button type="button" class="chip" data-g="${g}" aria-pressed="${g === ''}"
      style="min-height:36px;cursor:pointer">${g ? t(`group.${g}`) : t('set.all')}</button>`))}</div>`;
  el.innerHTML = head + groups.map((g) => html`<h3 data-group="${g}" style="margin:16px 0 6px">${t(`group.${g}`)}</h3><div class="list">${r.registry.filter((d) => d.group === g).map((d) => {
    const v = r.values[d.key];
    const id = `s-${org}-${d.key.replace(/\W/g, '-')}`;
    let ctl;
    if (d.kind === 'bool') ctl = html`<input class="switch" type="checkbox" role="switch" id="${id}" data-k="${d.key}" ${raw(v ? 'checked' : '')}>`;
    else if (d.kind === 'enum') ctl = html`<select id="${id}" data-k="${d.key}" style="width:auto">${d.options.map((o) =>
      raw(html`<option value="${o}" ${raw(o === v ? 'selected' : '')}>${optLabel(d, o)}</option>`))}</select>`;
    else if (d.kind === 'int') ctl = html`<input id="${id}" data-k="${d.key}" type="number" style="width:110px" value="${v}" min="${d.min ?? ''}" max="${d.max ?? ''}">`;
    else if (d.kind === 'list') ctl = html`<div class="row" data-list="${d.key}" role="group" aria-labelledby="${id}-l">${d.options.map((o) =>
      raw(html`<button type="button" class="chip" aria-pressed="${(v || []).includes(o)}" data-o="${JSON.stringify(o)}"
        style="min-height:40px;cursor:pointer;${(v || []).includes(o) ? 'background:var(--primary);color:var(--on-primary)' : ''}">${optLabel(d, o)}</button>`))}</div>`;
    else ctl = html`<input id="${id}" data-k="${d.key}" value="${v ?? ''}">`;
    return raw(html`<div style="flex-wrap:wrap"><div class="grow" style="min-width:200px"><label for="${id}" id="${id}-l" style="margin:0">${label(d)}</label>
      <div class="hint" style="margin:0">${help(d)}</div>
      ${here.has(d.key) ? raw(html`<button type="button" class="small" data-reset="${d.key}" style="border:0;background:none;color:var(--primary);padding:4px 0;cursor:pointer">${t('set.inherit')}</button>`) : ''}</div>
      ${raw(ctl)}</div>`);
  })}</div>`).join('');
  // Search and group filter: hide rows and empty groups (no reload, nothing saved).
  const rowsOf = () => [...el.querySelectorAll('.list > div')];
  let group = '';
  const filter = () => {
    const q = (el.querySelector(`#sf-${org}`)?.value || '').trim().toLowerCase();
    el.querySelectorAll('h3[data-group]').forEach((h) => {
      const list = h.nextElementSibling;
      let any = false;
      list.querySelectorAll(':scope > div').forEach((row) => {
        const show = (!group || h.dataset.group === group) && (!q || row.textContent.toLowerCase().includes(q) || (row.querySelector('[data-k],[data-list]')?.dataset.k || row.querySelector('[data-list]')?.dataset.list || '').toLowerCase().includes(q));
        row.hidden = !show; any ||= show;
      });
      h.hidden = list.hidden = !any;
    });
  };
  el.querySelector(`#sf-${org}`)?.addEventListener('input', filter);
  el.querySelectorAll('[data-g]').forEach((b) => (b.onclick = () => { group = b.dataset.g; el.querySelectorAll('[data-g]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); filter(); }));
  void rowsOf;

  const save = (key, value, ctl) => busy(ctl, async () => {
    await api('POST', `/api/orgs/${org}/settings`, { key, value });
    toast(t('act.saved'));
    await onChange?.();
    drawSettings(el, org, onChange, only);
  });
  el.querySelectorAll('[data-k]').forEach((c) => (c.onchange = () => {
    const d = r.registry.find((x) => x.key === c.dataset.k);
    save(d.key, d.kind === 'bool' ? c.checked : d.kind === 'int' ? Number(c.value) : c.value, c);
  }));
  el.querySelectorAll('[data-list]').forEach((box) => box.querySelectorAll('[data-o]').forEach((b) => (b.onclick = () => {
    const cur = new Set((r.values[box.dataset.list] || []).map((x) => JSON.stringify(x)));
    cur.has(b.dataset.o) ? cur.delete(b.dataset.o) : cur.add(b.dataset.o);
    save(box.dataset.list, [...cur].map((x) => JSON.parse(x)), b);
  })));
  el.querySelectorAll('[data-reset]').forEach((b) => (b.onclick = () => save(b.dataset.reset, null, b)));
}
