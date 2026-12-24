// Sign in with one identifier field, or register as a parent or teacher.
import { api } from '../api.js';
import { t, lang } from '../i18n.js';
import { html, raw, $, busy, formData } from '../ui.js';

export default function auth({ main, route, refreshMe, go }) {
  if (route === 'reset') return reset({ main, refreshMe, go });
  const reg = route === 'register';
  main.innerHTML = html`<div class="card stack" style="max-width:440px;margin:24px auto">
    <h1>${t(reg ? 'auth.registerTitle' : 'auth.loginTitle')}</h1>
    <p class="soft">${t(reg ? 'auth.registerLead' : 'auth.loginLead')}</p>
    <form id="f" novalidate>
      ${raw(reg ? html`
      <fieldset class="field" style="border:0;padding:0;margin:0 0 14px"><legend style="font-weight:700;margin-bottom:6px">${t('auth.iAm')}</legend>
        <div class="seg" role="radiogroup">
          <label style="margin:0"><input class="sr" type="radio" name="intent" value="parent" checked><span class="chip">${t('role.parent')}</span></label>
          <label style="margin:0"><input class="sr" type="radio" name="intent" value="teacher"><span class="chip">${t('role.teacher')}</span></label>
        </div></fieldset>
      <div class="field"><label for="name">${t('auth.name')}</label><input id="name" name="name" autocomplete="name" required maxlength="80"></div>` : '')}
      ${raw(reg ? html`
      <div class="field"><label for="ph">${t('auth.phone')}</label>
        <input id="ph" name="phone" type="tel" autocomplete="tel" inputmode="tel" placeholder="0771234567"></div>
      <div class="field"><label for="em">${t('auth.email')}</label>
        <input id="em" name="email" type="email" autocomplete="email" autocapitalize="off">
        <div class="hint">${t('auth.contactHint')}</div></div>` : html`
      <div class="field"><label for="id">${t('auth.identifier')}</label>
        <input id="id" name="identifier" autocomplete="username" required inputmode="email" autocapitalize="off">
        <div class="hint">${t('auth.identifierHint')}</div></div>`)}
      <div class="field"><label for="pw">${t(reg ? 'auth.newPassword' : 'auth.secret')}</label>
        <input id="pw" name="secret" type="password" autocomplete="${reg ? 'new-password' : 'current-password'}" required minlength="${reg ? 8 : 4}">
        ${raw(reg ? html`<div class="hint">${t('auth.passwordHint')}</div>` : '')}</div>
      <p class="err" id="err" role="alert"></p>
      <button class="btn" style="width:100%">${t(reg ? 'auth.register' : 'auth.login')}</button>
    </form>
    ${raw(reg ? '' : html`<p class="small"><a href="#/reset">${t('reset.link')}</a></p>`)}
    <p class="small">${t(reg ? 'auth.haveAccount' : 'auth.noAccount')} <a href="${reg ? '#/login' : '#/register'}">${t(reg ? 'auth.login' : 'auth.register')}</a></p>
  </div>`;
  // Keep the chosen role chip highlighted.
  main.querySelectorAll('input[name=intent]').forEach((r) => (r.onchange = () =>
    main.querySelectorAll('input[name=intent]').forEach((x) => (x.nextElementSibling.style.outline = x.checked ? '2px solid var(--primary)' : ''))));
  main.querySelector('input[name=intent]')?.onchange();

  $('#f', main).onsubmit = (ev) => {
    ev.preventDefault();
    const d = formData(ev.target);
    const body = reg
      ? { name: d.name, password: d.secret, lang, intent: d.intent, phone: d.phone.trim(), email: d.email.trim() }
      : { identifier: d.identifier.trim(), secret: d.secret };
    busy(ev.submitter, async () => {
      await api('POST', reg ? '/api/auth/register' : '/api/auth/login', body);
      await refreshMe();
      go('#/');
    }, $('#err', main));
  };
}

// Forgot password (adults with an email): ask for a 6-digit code, then set a new password with it.
function reset({ main, refreshMe, go }) {
  main.innerHTML = html`<div class="card stack" style="max-width:440px;margin:24px auto">
    <h1>${t('reset.title')}</h1><p class="soft">${t('reset.lead')}</p>
    <form id="s" novalidate><div class="field"><label for="em">${t('auth.email')}</label>
      <input id="em" name="identifier" type="email" autocomplete="email" autocapitalize="off" required></div>
      <p class="small soft">${t('reset.phone')}</p><p class="err" id="e1" role="alert"></p>
      <button class="btn" style="width:100%">${t('reset.send')}</button></form>
    <form id="f" novalidate hidden><p class="ok" role="status">${t('reset.sent')}</p>
      <div class="field"><label for="code">${t('reset.code')}</label><input id="code" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required></div>
      <div class="field"><label for="pw">${t('reset.new')}</label><input id="pw" name="password" type="password" autocomplete="new-password" minlength="8" required>
        <div class="hint">${t('auth.passwordHint')}</div></div>
      <p class="err" id="e2" role="alert"></p><button class="btn" style="width:100%">${t('reset.go')}</button></form>
    <p class="small"><a href="#/login">${t('auth.login')}</a></p></div>`;
  let who = '';
  $('#s', main).onsubmit = (ev) => {
    ev.preventDefault();
    who = formData(ev.target).identifier.trim();
    busy(ev.submitter, async () => {
      await api('POST', '/api/auth/reset/start', { identifier: who });
      $('#s', main).hidden = true; $('#f', main).hidden = false; $('#code', main).focus();
    }, $('#e1', main));
  };
  $('#f', main).onsubmit = (ev) => {
    ev.preventDefault();
    const d = formData(ev.target);
    busy(ev.submitter, async () => {
      await api('POST', '/api/auth/reset/finish', { identifier: who, code: d.code.trim(), password: d.password });
      await refreshMe(); go('#/');
    }, $('#e2', main));
  };
}
