// Student helpers (#/helpers): times tables and a hundred square that read numbers aloud, and a focus timer.
import { t, lang } from '../i18n.js';
import { html, raw, icon, speak } from '../ui.js';
import { countdown } from './tools.js';

export default async function helpersView({ main }) {
  let table = 2, step = 0;
  main.innerHTML = html`<h1>${t('helpers.title')}</h1><p class="soft">${t('helpers.lead')}</p>
    <div class="tool-grid">
      <section class="card tool"><h2>${icon.num}${t('helpers.tables')}</h2>
        <div class="row" id="tpick">${Array.from({ length: 12 }, (_, i) => raw(html`<button type="button" class="btn small ghost" data-t="${i + 1}">${i + 1}</button>`))}</div>
        <div class="times" id="times"></div></section>
      <section class="card tool"><h2>${icon.ok}${t('helpers.focus')}</h2><p class="small soft">${t('helpers.focusHint')}</p><div id="timer"></div></section>
      <section class="card tool wide"><h2>${icon.num}${t('helpers.hundred')}</h2>
        <div class="row"><span class="small">${t('helpers.multiples')}</span>${[0, 2, 3, 5, 10].map((m) =>
          raw(html`<button type="button" class="btn small ghost" data-m="${m}">${m || t('helpers.none')}</button>`))}</div>
        <div class="hundred" id="hundred">${Array.from({ length: 100 }, (_, i) => raw(html`<button type="button" data-n="${i + 1}">${i + 1}</button>`))}</div></section>
    </div>`;
  const drawTable = () => {
    main.querySelectorAll('[data-t]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.t) === table)));
    main.querySelector('#times').innerHTML = Array.from({ length: 12 }, (_, i) =>
      html`<button type="button" data-say="${table} × ${i + 1} = ${table * (i + 1)}" style="animation-delay:${i * 0.03}s">${table} × ${i + 1} = <b>${table * (i + 1)}</b></button>`).join('');
    main.querySelectorAll('[data-say]').forEach((b) => (b.onclick = () => speak(b.dataset.say.replace('×', lang === 'en' ? 'times' : '×'), lang)));
  };
  main.querySelectorAll('[data-t]').forEach((b) => (b.onclick = () => { table = Number(b.dataset.t); drawTable(); }));
  drawTable();
  countdown(main.querySelector('#timer'), [5, 10, 15, 20]);
  main.querySelectorAll('[data-m]').forEach((b) => (b.onclick = () => {
    step = Number(b.dataset.m);
    main.querySelectorAll('#hundred [data-n]').forEach((c) => c.classList.toggle('hit', step > 0 && Number(c.dataset.n) % step === 0));
  }));
  main.querySelectorAll('#hundred [data-n]').forEach((c) => (c.onclick = () => speak(c.dataset.n, lang)));
}
