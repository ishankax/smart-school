// Phone remote (#/remote[/<code>]): the teacher, signed in on a phone with the same account as the board, moves the
// lesson, blanks the board, shows answers, picks a name and starts the timer while walking around the class.
import { t } from '../i18n.js';
import { html, raw, icon } from '../ui.js';
import { joinRoom } from '../smartboard/room.js';

let conn = null, lock = null;
addEventListener('hashchange', () => {
  if (location.hash.startsWith('#/remote')) return;
  conn?.close();
  conn = null;
  lock?.release().catch(() => {});
  lock = null;
});

export default async function remote({ main, args, go }) {
  conn?.close();
  conn = null;
  const code = String(args[0] || '').replace(/\D/g, '');
  if (code.length !== 6) {
    main.innerHTML = html`<div class="sb sb-rc"><h1>${t('sb.remote')}</h1><p>${t('sb.remoteCode')}</p>
      <form id="f" class="row"><input id="c" inputmode="numeric" autocomplete="off" maxlength="7" pattern="[0-9 ]*" aria-label="${t('sb.remoteCode')}"
        style="font-size:32px;width:7em;letter-spacing:.15em"><button class="btn">${t('sb.join')}</button></form>
      <a class="btn ghost" href="#/">${icon.home}${t('sb.exit')}</a></div>`;
    main.querySelector('#f').onsubmit = (e) => { e.preventDefault(); go(`#/remote/${main.querySelector('#c').value.replace(/\D/g, '')}`); };
    main.querySelector('#c').focus();
    return;
  }
  main.innerHTML = html`<div class="sb sb-rc">
    <p class="small soft" id="link">${t('sb.link.retry')}</p>
    <h2 id="title">…</h2><p class="sb-count" id="count"></p>
    <div class="sb-rc-move">
      <button type="button" class="btn ghost" data-t="prev" aria-label="${t('lesson.prev')}">${icon.left}</button>
      <button type="button" class="btn" data-t="next" aria-label="${t('lesson.nextStep')}">${icon.right}</button></div>
    <div class="row sb-rc-tools">
      <button type="button" class="btn ghost" data-t="blank" id="blank" aria-pressed="false">${t('sb.blank')}</button>
      <button type="button" class="btn ghost" data-t="answer" id="answer" disabled>${t('sb.answer')}</button>
      <button type="button" class="btn ghost" data-t="pick">${t('sb.names')}</button></div>
    <p class="sb-pick" id="name" hidden></p>
    <div class="row sb-rc-tools">${[1, 2, 3, 5].map((m) => raw(html`<button type="button" class="btn small ghost" data-t="timer" data-min="${m}">${t('tools.min', { n: m })}</button>`))}</div>
    <div class="row"><button type="button" class="btn small ghost" data-t="first">${t('sb.again')}</button>
      <a class="btn small ghost" href="#/">${t('sb.exit')}</a></div></div>`;
  const $ = (s) => main.querySelector(s);
  conn = joinRoom(code, 'remote', (m) => {
    if (m.t !== 'state') return;
    $('#title').textContent = m.title || '';
    $('#count').textContent = t('lesson.step', { n: m.at + 1, m: m.n });
    $('#blank').setAttribute('aria-pressed', String(!!m.blank));
    $('#answer').disabled = !m.answer;
    if (m.name) { $('#name').hidden = false; $('#name').textContent = m.name; }
  }, (s) => {
    $('#link').textContent = s === 'gone' ? t('sb.remoteGone') : t(`sb.link.${s}`);
  });
  main.querySelectorAll('[data-t]').forEach((b) => (b.onclick = () => {
    navigator.vibrate?.(15);
    conn?.send(b.dataset.min ? { t: 'timer', min: Number(b.dataset.min) } : { t: b.dataset.t });
  }));
  // Keep the phone awake while it is the remote.
  navigator.wakeLock?.request('screen').then((l) => (lock = l)).catch(() => {});
}
