// A child's record card in a sheet: notes, health notes, height and weight history. Opened from a class's Students tab.
import { api } from '../api.js';
import { t } from '../i18n.js';
import { html, raw, openSheet, busy, toast, formData } from '../ui.js';

const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Colombo' });

export async function openProfile(id, name) {
  const r = await api('GET', `/api/users/${id}/profile`);
  const p = r.profile || {};
  const ro = r.canEdit ? '' : 'readonly';
  const panel = openSheet(html`<h2>${name}</h2>
    <form id="pf" style="margin-top:12px">
      <div class="field"><label for="pn">${t('prof.notes')}</label>
        <textarea id="pn" name="notes" rows="3" maxlength="1000" ${raw(ro)}>${p.notes || ''}</textarea></div>
      <div class="field"><label for="ph">${t('prof.health')}</label>
        <textarea id="ph" name="healthNotes" rows="3" maxlength="1000" ${raw(ro)}>${p.healthNotes || ''}</textarea>
        <div class="hint">${t('prof.healthHint')}</div></div>
      <p class="err" role="alert"></p>
      ${r.canEdit ? raw(html`<button class="btn" style="width:100%">${t('act.save')}</button>`) : ''}</form>
    <div class="sec"><h2>${t('prof.growth')}</h2></div>
    <div id="ms"></div>
    ${r.canEdit ? raw(html`<form id="mf" class="row" style="margin-top:12px">
      <label>${t('prof.date')}<input type="date" name="day" value="${today()}" max="${today()}" required></label>
      <label>${t('prof.height')}<input type="number" name="heightCm" min="60" max="200" step="0.1" inputmode="decimal"></label>
      <label>${t('prof.weight')}<input type="number" name="weightKg" min="8" max="120" step="0.1" inputmode="decimal"></label>
      <p class="err" role="alert"></p>
      <button class="btn small">${t('act.add')}</button></form>`) : ''}`);
  let list = r.measures;
  const draw = () => {
    panel.querySelector('#ms').innerHTML = list.length
      ? html`<table class="reg"><thead><tr><th scope="col">${t('prof.date')}</th><th scope="col">${t('prof.height')}</th>
          <th scope="col">${t('prof.weight')}</th></tr></thead><tbody>${list.map((m) => raw(html`<tr><td>${m.day}</td>
          <td>${m.heightCm ?? '-'}</td><td>${m.weightKg ?? '-'}</td></tr>`))}</tbody></table>`
      : html`<p class="small soft">${t('prof.noGrowth')}</p>`;
  };
  draw();
  const pf = panel.querySelector('#pf');
  pf.onsubmit = (ev) => {
    ev.preventDefault();
    busy(ev.submitter, async () => {
      await api('POST', `/api/users/${id}/profile`, { notes: pf.notes.value, healthNotes: pf.healthNotes.value });
      toast(t('act.saved'));
    }, pf.querySelector('.err'));
  };
  const mf = panel.querySelector('#mf');
  if (mf) {
    mf.onsubmit = (ev) => {
      ev.preventDefault();
      const d = formData(mf);
      const num = (v) => (v === '' || v == null ? null : Number(v));
      busy(ev.submitter, async () => {
        const m = { day: d.day, heightCm: num(d.heightCm), weightKg: num(d.weightKg) };
        await api('POST', `/api/users/${id}/measures`, m);
        list = [m, ...list.filter((x) => x.day !== m.day)].sort((a, b) => (a.day < b.day ? 1 : -1));
        mf.heightCm.value = ''; mf.weightKg.value = '';
        draw();
        toast(t('act.saved'));
      }, mf.querySelector('.err'));
    };
  }
}
