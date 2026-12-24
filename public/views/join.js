// Class quiz on a pupil's device (#/join[/<code>]): the pupil, signed in, taps an answer for the question on the board.
// The board shows only how many chose each option; each pupil sees their own right or wrong and their score.
import { t, lang } from '../i18n.js';
import { html, raw, icon } from '../ui.js';
import { loadPics } from '../activities/index.js';
import { joinRoom } from '../smartboard/room.js';
import { label, questionHtml } from '../smartboard/quizview.js';

let conn = null;
addEventListener('hashchange', () => {
  if (location.hash.startsWith('#/join')) return;
  conn?.close();
  conn = null;
});

export default async function join({ main, args, go, state }) {
  conn?.close();
  conn = null;
  const code = String(args[0] || '').replace(/\D/g, '');
  if (code.length !== 6) {
    main.innerHTML = html`<div class="sb sb-join"><h1>${t('sb.quiz')}</h1><p>${t('sb.remoteCode')}</p>
      <form id="f" class="row"><input id="c" inputmode="numeric" autocomplete="off" maxlength="7" aria-label="${t('sb.remoteCode')}"
        style="font-size:32px;width:7em;letter-spacing:.15em"><button class="btn">${t('sb.join')}</button></form>
      <a class="btn ghost" href="#/">${icon.home}${t('sb.exit')}</a></div>`;
    main.querySelector('#f').onsubmit = (e) => { e.preventDefault(); go(`#/join/${main.querySelector('#c').value.replace(/\D/g, '')}`); };
    main.querySelector('#c').focus();
    return;
  }
  const pics = await loadPics();
  const o = { pics, lang, t };
  let cur = null, mine = null, right = 0, asked = 0, seen = new Set();
  main.innerHTML = html`<div class="sb sb-join"><p class="small soft row"><span>${state.me.user.name}</span><span class="sb-gap"></span>
    <span id="link">${t('sb.link.retry')}</span></p><div id="box"><p class="sb-big">${t('sb.wait')}</p></div></div>`;
  const box = main.querySelector('#box');
  const draw = (revealA = null) => {
    if (!cur) return;
    box.innerHTML = html`<p class="small soft">${t('activity.progress', { n: cur.i + 1, m: cur.n })}</p>${raw(questionHtml(cur, o))}
      <div class="sb-opts">${cur.opts.map(([v, s], k) => raw(html`<button type="button" class="sb-opt c${k} ${v === mine ? 'sent' : ''}
        ${revealA === null ? '' : v === revealA ? 'ok' : v === mine ? 'no' : 'dim'}" data-v="${v}" ${revealA === null ? '' : 'disabled'}>
        <span class="sb-opt-l">${raw(label(s, o))}</span></button>`))}</div>
      <p class="sb-big" role="status">${revealA === null ? (mine === null ? '' : t('sb.sent'))
        : mine === revealA ? t('activity.right') : t('sb.notThisTime')}</p>`;
    box.querySelectorAll('[data-v]').forEach((b) => (b.onclick = () => {
      mine = Number(b.dataset.v);
      navigator.vibrate?.(20);
      conn.send({ t: 'ans', i: cur.i, v: mine });
      draw();
    }));
  };
  conn = joinRoom(code, 'pupil', (m) => {
    if (m.t === 'lobby') { cur = null; box.innerHTML = html`<h2>${m.title || ''}</h2><p class="sb-big">${t('sb.wait')}</p>`; }
    else if (m.t === 'q') {
      if (m.i === 0 && cur?.i !== 0 && seen.size) { right = 0; asked = 0; seen = new Set(); } // the teacher started again
      if (cur?.i !== m.i) mine = null;
      cur = m;
      draw();
    } else if (m.t === 'reveal' && cur && m.i === cur.i) {
      if (!seen.has(m.i)) { seen.add(m.i); asked++; if (mine === m.a) right++; }
      draw(m.a);
    } else if (m.t === 'end') {
      cur = null;
      box.innerHTML = html`<p class="sb-big">${icon.star}${t('sb.done')}</p><p class="sb-big">${t('sb.myScore', { n: right, m: asked })}</p>`;
    }
  }, (s) => {
    main.querySelector('#link').textContent = s === 'gone' ? t('sb.joinGone') : t(`sb.link.${s}`);
  });
}
