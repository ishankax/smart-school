// Class notices and parent-teacher messages: the teacher's two class tabs and the parent card's block.
import { api } from '../api.js';
import { t } from '../i18n.js';
import { html, raw, busy, toast, formData, openSheet, initials } from '../ui.js';

const when = (s) => new Date(s * 1000).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

// One message list, oldest first; the reader's own side sits on the right.
function bubbles(msgs, mineIsTeacher) {
  if (!msgs.length) return html`<p class="small soft">${t('msg.none')}</p>`;
  return html`<div class="msgs">${msgs.map((m) => raw(html`<div class="msg ${!!m.fromTeacher === mineIsTeacher ? 'mine' : ''} ${m.kind}">
    ${m.kind === 'meeting' ? raw(html`<span class="chip">${t('msg.meeting')}</span>`) : ''}
    <p>${m.body}</p><span class="small soft">${m.fromName} · ${when(m.at)}</span></div>`))}</div>`;
}

function noticeCard(x, del) {
  return html`<article class="card notice">
    <div class="row" style="justify-content:space-between"><h3 class="grow" style="margin:0">${x.title}</h3>
      ${del ? raw(html`<button class="btn ghost small no-print" data-del="${x.id}">${t('act.remove')}</button>`) : ''}</div>
    ${x.day ? raw(html`<p class="small soft" style="margin:4px 0">${t('notice.on', { d: x.day })}</p>`) : ''}
    ${x.body.split('\n').filter(Boolean).map((l) => raw(html`<p style="margin:4px 0">${l}</p>`))}</article>`;
}

export async function noticesTab({ c, pane }) {
  let r = await api('GET', `/api/classes/${c.id}/notices`);
  const draw = () => {
    pane.innerHTML = html`
      <details class="card no-print" ${r.notices.length ? '' : 'open'}><summary><b>${t('notice.add')}</b></summary>
        <form id="nf" style="margin-top:12px">
          <div class="field"><label for="nt">${t('notice.title')}</label><input id="nt" name="title" maxlength="120" required></div>
          <div class="field"><label for="nb">${t('notice.body')}</label><textarea id="nb" name="body" rows="4" maxlength="2000" required></textarea></div>
          <div class="field"><label for="nd">${t('notice.day')}</label><input id="nd" type="date" name="day"></div>
          <p class="small soft">${t('notice.who')}</p>
          <p class="err" role="alert"></p><button class="btn">${t('notice.post')}</button></form></details>
      ${r.notices.length ? '' : raw(html`<p class="card empty">${t('notice.none')}</p>`)}
      ${r.notices.map((x) => raw(noticeCard(x, true)))}`;
    const f = pane.querySelector('#nf');
    f.onsubmit = (ev) => {
      ev.preventDefault();
      busy(ev.submitter, async () => { r = await api('POST', `/api/classes/${c.id}/notices`, formData(f)); draw(); toast(t('notice.posted')); }, f.querySelector('.err'));
    };
    pane.querySelectorAll('[data-del]').forEach((b) => (b.onclick = () => {
      if (!confirm(t('notice.delConfirm'))) return;
      busy(b, async () => { r = await api('DELETE', `/api/classes/${c.id}/notices/${b.dataset.del}`); draw(); });
    }));
  };
  draw();
}

// Thread view with a send form; `post(body, kind)` returns the new thread.
function threadPane(box, r, { teacher, post }) {
  const draw = () => {
    box.innerHTML = html`${raw(bubbles(r.messages, teacher))}
      <form class="msg-form">
        <div class="field"><label for="mb">${t('msg.write')}</label><textarea id="mb" name="body" rows="3" maxlength="1000" required></textarea></div>
        ${teacher ? raw(html`<label class="check"><input type="checkbox" name="meeting"> ${t('msg.asMeeting')}</label>`) : ''}
        <p class="err" role="alert"></p><button class="btn">${t('msg.send')}</button></form>`;
    box.querySelector('.msgs')?.lastElementChild?.scrollIntoView({ block: 'nearest' });
    const f = box.querySelector('form');
    f.onsubmit = (ev) => {
      ev.preventDefault();
      const d = formData(f);
      busy(ev.submitter, async () => { r = await post(d.body, d.meeting ? 'meeting' : 'msg'); draw(); }, f.querySelector('.err'));
    };
  };
  draw();
}

export async function messagesTab({ c, pane, args }) {
  const child = Number(args[2]);
  if (child) {
    const r = await api('GET', `/api/classes/${c.id}/messages/${child}`);
    const { threads } = await api('GET', `/api/classes/${c.id}/messages`);
    const k = threads.find((x) => x.childId === child);
    pane.innerHTML = html`<a class="small no-print" href="#/class/${c.id}/messages">${t('msg.all')}</a>
      <h2>${k?.name || ''}</h2>${k && !k.parents ? raw(html`<p class="small soft">${t('msg.noParent')}</p>`) : ''}<div id="th"></div>`;
    threadPane(pane.querySelector('#th'), r, { teacher: true, post: (body, kind) => api('POST', `/api/classes/${c.id}/messages/${child}`, { body, kind }) });
    return;
  }
  const { threads } = await api('GET', `/api/classes/${c.id}/messages`);
  pane.innerHTML = html`<p class="small soft">${t('msg.intro')}</p>
    ${threads.length ? '' : raw(html`<p class="card empty">${t('class.noStudents')}</p>`)}
    <div class="list">${threads.map((x) => raw(html`<a class="row card" href="#/class/${c.id}/messages/${x.childId}">
      <span class="avatar">${initials(x.name)}</span>
      <div class="grow"><b>${x.name}</b><div class="small soft">${x.count ? t('msg.count', { n: x.count }) : t('msg.none')}${
        x.parents ? '' : ` · ${t('msg.noParentShort')}`}</div></div>
      ${x.unread ? raw(html`<span class="chip badge" aria-label="${t('msg.unread', { n: x.unread })}">${x.unread}</span>`) : ''}</a>`))}</div>`;
}

// Parent card block: the child's latest notices and a message button per class.
export function boardBlock(b) {
  if (!b?.classes.length) return '';
  return html`${b.classes.map((c) => raw(html`<div class="board-line">
    ${c.notices.slice(0, 2).map((x) => raw(html`<p class="small" style="margin:6px 0 0"><span class="chip">${t('notice.chip')}</span> <b>${x.title}</b>${
      x.day ? ` · ${x.day}` : ''}</p>`))}
    ${b.canMessage ? raw(html`<button class="btn small ghost" style="margin-top:6px" data-msg="${c.id}">${t('msg.teacher', { name: c.teacher })}${
      c.unread ? raw(html` <span class="chip badge">${c.unread}</span>`) : ''}</button>`) : ''}</div>`))}`;
}

export function wireBoard(box, childId, b) {
  box.querySelectorAll('[data-msg]').forEach((btn) => (btn.onclick = () => busy(btn, async () => {
    const cls = b.classes.find((x) => x.id == btn.dataset.msg);
    const r = await api('GET', `/api/users/${childId}/messages?class=${cls.id}`);
    btn.querySelector('.badge')?.remove();
    const panel = openSheet(html`<h2>${t('msg.teacher', { name: cls.teacher })}</h2>
      ${cls.notices.length ? raw(html`<details><summary>${t('notice.all', { n: cls.notices.length })}</summary>${cls.notices.map((x) => raw(noticeCard(x, false)))}</details>`) : ''}
      <div id="th"></div>`);
    threadPane(panel.querySelector('#th'), r, { teacher: false, post: (body) => api('POST', `/api/users/${childId}/messages`, { classId: cls.id, body }) });
    panel.querySelector('textarea')?.focus();
  })));
}
