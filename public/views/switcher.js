// Account switcher: everyone signed in on this device, as avatars in a bottom sheet.
import { api } from '../api.js';
import { t } from '../i18n.js';
import { html, raw, openSheet, closeSheet, busy, initials, icon } from '../ui.js';

export default async function switcher({ main, state, refreshMe, go }) {
  main.innerHTML = html`<div class="card empty">${t('switch.loading')}</div>`;
  const { accounts } = await api('GET', '/api/device/accounts');
  // A parent's own children can take over the device without a PIN, even before their first sign-in here.
  for (const c of state.me.children || []) if (!accounts.some((a) => a.id === c.id)) accounts.push(c);
  const me = state.me.user.id;
  const panel = openSheet(html`<h2>${t('switch.title')}</h2><p class="soft">${t('switch.lead')}</p>
    <div class="list" id="acc">${accounts.map((a) => raw(html`<button type="button" class="row" data-id="${a.id}" data-pin="${a.secret_kind === 'pin'}"
        style="border:0;background:none;width:100%;text-align:left;cursor:pointer;min-height:64px">
        <span class="avatar">${initials(a.name)}</span><span class="grow"><b>${a.name}</b><br>
        <span class="small soft">${a.grade ? t('grade.n', { n: a.grade }) : a.username || a.phone || a.email || ''}</span></span>
        ${a.id === me ? raw(html`<span class="chip ok">${t('switch.current')}</span>`) : ''}</button>`))}</div>
    <div id="ask"></div>
    <div class="row" style="margin-top:14px">
      <a class="btn ghost" href="#/login/add" id="add">${icon.plus}${t('switch.add')}</a>
      <button class="btn ghost" id="out">${t('switch.logout')}</button></div>`);

  const pick = (id, secret) => api('POST', '/api/device/switch', { userId: id, ...(secret ? { secret } : {}) });
  panel.querySelectorAll('[data-id]').forEach((b) => (b.onclick = () => {
    const id = Number(b.dataset.id);
    if (id === me) return closeSheet(), go('#/');
    busy(b, async () => {
      try {
        await pick(id);
      } catch (e) {
        if (e.error !== 'need_secret') throw e;
        return askSecret(id, b.dataset.pin === 'true');
      }
      await refreshMe(); go('#/');
    });
  }));

  function askSecret(id, pin) {
    const box = panel.querySelector('#ask');
    box.innerHTML = html`<form class="card"><label for="sec">${t(pin ? 'switch.pin' : 'switch.password')}</label>
      <input id="sec" type="password" ${raw(pin ? 'inputmode="numeric" maxlength="6"' : '')} autocomplete="off" required>
      <p class="err" role="alert"></p><button class="btn">${t('switch.go')}</button></form>`;
    const f = box.firstElementChild;
    f.sec.focus();
    f.onsubmit = (ev) => {
      ev.preventDefault();
      busy(ev.submitter, async () => { await pick(id, f.sec.value); await refreshMe(); go('#/'); }, f.querySelector('.err'));
    };
  }
  panel.querySelector('#out').onclick = async () => {
    await api('POST', '/api/auth/logout', {}).catch(() => {});
    await refreshMe(); go('#/login');
  };
  main.innerHTML = html`<div class="card empty"><button class="btn" id="re">${t('switch.title')}</button></div>`;
  main.querySelector('#re').onclick = () => switcher({ main, state, refreshMe, go });
}
