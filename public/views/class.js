// One class: Students, Attendance register, term Plan and Record book. #/class/<id>/<tab>
import { api } from '../api.js';
import { t, lang } from '../i18n.js';
import { html, raw, busy, initials, toast, formData } from '../ui.js';
import { openProfile } from './profile.js';
import { noticesTab, messagesTab } from './board.js';

const TABS = ['students', 'practice', 'attendance', 'plan', 'record', 'competencies', 'marks', 'groups', 'tasks', 'notices', 'messages'];
const LEVELS = ['far', 'near', 'proficient'];
const MARKS = ['present', 'late', 'absent'];
const STATUS = ['done', 'partly', 'not'];

// Dates are 'YYYY-MM-DD' in Sri Lanka time, like the API.
export const localDay = (d = new Date()) => d.toLocaleDateString('en-CA', { timeZone: 'Asia/Colombo' });
const addDays = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
export const monday = (day) => addDays(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7));

export default async function classView(ctx) {
  const { main, args, go } = ctx;
  const id = Number(args[0]);
  const tab = TABS.includes(args[1]) ? args[1] : 'students';
  const { class: c, students } = await api('GET', `/api/classes/${id}`);
  main.innerHTML = html`
    <div class="sec no-print"><h1 style="margin:0">${c.name}</h1>
      <span class="chip">${t('grade.n', { n: c.grade })}</span></div>
    <nav class="tabs no-print" role="tablist">${TABS.map((k) => raw(html`<a role="tab" href="#/class/${id}/${k}"
      aria-selected="${k === tab}" class="${k === tab ? 'on' : ''}">${t(`class.tab.${k}`)}</a>`))}</nav>
    <section id="pane"></section>`;
  const pane = main.querySelector('#pane');
  main.querySelector('.tabs .on')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  const ctx2 = { ...ctx, c, students, pane, reload: () => go(`#/class/${id}/${tab}`) };
  await { students: studentsTab, practice: practiceTab, attendance: attendanceTab, plan: planTab, record: recordTab, competencies: competencyTab, marks: marksTab, groups: groupsTab, tasks: tasksTab, notices: noticesTab, messages: messagesTab }[tab](ctx2);
}

async function studentsTab({ c, students, pane, render }) {
  // Children the teacher can already see: ones they made, and students of their schools and classes.
  const [{ children }, { members }] = await Promise.all([
    api('GET', '/api/children').catch(() => ({ children: [] })),
    api('GET', `/api/orgs/${c.org_id}/members?role=student`).catch(() => ({ members: [] }))]);
  const inClass = new Set(students.map((s) => s.id));
  const seen = new Set();
  const choices = [...children, ...members.filter((m) => m.status === 'active').map((m) => ({ id: m.userId, name: m.name }))]
    .filter((k) => !inClass.has(k.id) && !seen.has(k.id) && seen.add(k.id));
  pane.innerHTML = html`
    <div class="card list">${students.length ? students.map((s) => raw(html`<div>
        <span class="avatar" style="width:40px;height:40px;font-size:15px">${initials(s.name)}</span>
        <div class="grow"><button class="link" data-prof="${s.id}"><b>${s.name}</b></button><div class="small soft">${s.username || ''}</div></div>
        <button class="btn ghost small" data-rm="${s.id}" aria-label="${t('act.remove')} ${s.name}">${t('act.remove')}</button></div>`))
      : raw(html`<p class="empty">${t('class.noStudents')}</p>`)}</div>
    <form class="card row" id="add" style="margin-top:12px">
      <label class="grow"><span class="small soft">${t('class.addStudent')}</span>
        <select name="u" required>${choices.length
          ? choices.map((k) => raw(html`<option value="${k.id}">${k.name}${k.grade ? ` · ${t('grade.n', { n: k.grade })}` : ''}</option>`))
          : raw(html`<option value="">${t('class.noChoices')}</option>`)}</select></label>
      <button class="btn" ${choices.length ? '' : 'disabled'}>${t('act.add')}</button>
      <p class="err" role="alert" style="width:100%"></p></form>
    <p class="small soft">${t('class.addHelp')}</p>`;
  const f = pane.querySelector('#add');
  f.onsubmit = (ev) => {
    ev.preventDefault();
    busy(ev.submitter, async () => {
      await api('POST', `/api/classes/${c.id}/students`, { userId: Number(f.u.value) });
      render();
    }, f.querySelector('.err'));
  };
  pane.querySelectorAll('[data-prof]').forEach((b) => (b.onclick = () => openProfile(Number(b.dataset.prof), b.textContent)));
  pane.querySelectorAll('[data-rm]').forEach((b) => (b.onclick = (ev) => busy(ev.currentTarget, async () => {
    await api('POST', `/api/classes/${c.id}/students/${b.dataset.rm}/remove`, {});
    render();
  })));
}

// Each pupil's practice questions in the last 7 days, weakest first, so the teacher sees who needs help.
async function practiceTab({ c, pane }) {
  const r = await api('GET', `/api/classes/${c.id}/practice`);
  const pct = (x) => (x.answered ? Math.round((100 * x.correct) / x.answered) : null);
  const rows = r.students.sort((a, b) => (pct(a) ?? 101) - (pct(b) ?? 101));
  pane.innerHTML = html`<div class="card" style="overflow-x:auto"><p class="soft small">${t('class.practiceIntro', { n: r.days })}</p>
    <table><thead><tr><th>${t('class.student')}</th><th>${t('class.answered')}</th><th>${t('class.right')}</th><th>${t('class.weakest')}</th><th>${t('class.lastSeen')}</th></tr></thead>
    <tbody>${rows.map((x) => raw(html`<tr><td>${x.name}</td><td>${x.answered}</td>
      <td>${pct(x) === null ? '-' : raw(html`<span class="chip ${pct(x) >= 70 ? 'ok' : pct(x) >= 40 ? '' : 'warn'}">${pct(x)}%</span>`)}</td>
      <td>${x.weakest ? t(`subject.${x.weakest}`) : '-'}</td><td class="small">${x.last ? new Date(x.last * 1000).toLocaleDateString() : t('class.notYet')}</td></tr>`))}</tbody></table></div>`;
}

async function attendanceTab({ c, students, pane }) {
  let day = localDay();
  const draw = async () => {
    const r = await api('GET', `/api/classes/${c.id}/attendance?day=${day}`);
    const mark = new Map(r.marks.map((m) => [m.userId, m.status]));
    pane.innerHTML = html`
      <div class="row no-print" style="align-items:end">
        <label><span class="small soft">${t('class.day')}</span><input type="date" id="day" value="${day}" max="${r.today}"></label>
        <button class="btn ghost" id="all" ${r.markable && students.length ? '' : 'disabled'}>${t('class.allPresent')}</button></div>
      ${r.markable ? '' : raw(html`<p class="card small">${t('class.notMarkable')}</p>`)}
      <div class="card list register">${students.length ? students.map((s) => raw(html`<div>
          <div class="grow"><b>${s.name}</b></div>
          <div class="seg" role="radiogroup" aria-label="${s.name}">${MARKS.map((m) => raw(html`<button type="button"
            role="radio" aria-checked="${mark.get(s.id) === m}" class="${m} ${mark.get(s.id) === m ? 'on' : ''}" data-u="${s.id}" data-m="${m}"
            ${r.markable ? '' : 'disabled'}>${t(`att.${m}`)}</button>`))}</div></div>`))
        : raw(html`<p class="empty">${t('class.noStudents')}</p>`)}</div>
      <div class="row no-print" style="margin-top:12px"><button class="btn" id="save" ${r.markable && students.length ? '' : 'disabled'}>${t('act.save')}</button>
        <span class="small soft" id="count"></span></div>
      <div id="month"></div>`;
    const count = () => (pane.querySelector('#count').textContent = t('class.marked', { n: mark.size, total: students.length }));
    const pick = (u, m) => {
      mark.set(u, m);
      pane.querySelectorAll(`[data-u="${u}"]`).forEach((b) => {
        const on = b.dataset.m === m;
        b.classList.toggle('on', on);
        b.setAttribute('aria-checked', on);
      });
      count();
    };
    count();
    pane.querySelectorAll('[data-u]').forEach((b) => (b.onclick = () => pick(Number(b.dataset.u), b.dataset.m)));
    pane.querySelector('#all').onclick = () => students.forEach((s) => pick(s.id, 'present'));
    pane.querySelector('#day').onchange = (ev) => { if (ev.target.value) { day = ev.target.value; draw(); } };
    pane.querySelector('#save').onclick = (ev) => busy(ev.currentTarget, async () => {
      const marks = [...mark].map(([userId, status]) => ({ userId, status }));
      await api('POST', `/api/classes/${c.id}/attendance`, { day, marks });
      toast(t('act.saved'));
      month(c, pane.querySelector('#month'), day.slice(0, 7));
    });
    month(c, pane.querySelector('#month'), day.slice(0, 7));
  };
  await draw();
}

// The month register: one row per child, one column per marked day, totals; printable.
async function month(c, box, m) {
  const r = await api('GET', `/api/classes/${c.id}/attendance/month?month=${m}`);
  const days = [...new Set(r.marks.map((x) => x.day))].sort();
  const at = new Map(r.marks.map((x) => [`${x.userId}|${x.day}`, x.status]));
  const short = { present: '✓', late: 'L', absent: '✗' };
  box.innerHTML = html`<div class="sec"><h2>${t('class.month', { month: m })}</h2>
      <button class="btn ghost small no-print" id="print">${t('act.print')}</button></div>
    <div class="card scroll-x"><table class="reg">
      <thead><tr><th scope="col">${t('class.student')}</th>${days.map((d) => raw(html`<th scope="col">${d.slice(8)}</th>`))}
        <th scope="col">${t('att.present')}</th><th scope="col">${t('att.late')}</th><th scope="col">${t('att.absent')}</th><th scope="col">%</th></tr></thead>
      <tbody>${r.students.map((s) => {
        const p = s.present || 0, l = s.late || 0, a = s.absent || 0, n = p + l + a;
        return raw(html`<tr><th scope="row">${s.name}</th>${days.map((d) => raw(html`<td class="${at.get(`${s.id}|${d}`) || ''}">${short[at.get(`${s.id}|${d}`)] || ''}</td>`))}
          <td>${p}</td><td>${l}</td><td>${a}</td><td>${n ? Math.round(((p + l) * 100) / n) : '-'}</td></tr>`);
      })}</tbody></table>
      ${days.length ? '' : raw(html`<p class="empty">${t('class.noMarks')}</p>`)}</div>`;
  box.querySelector('#print').onclick = () => window.print();
}

async function planTab({ c, pane, render }) {
  const term = Number(sessionStorage.getItem(`term:${c.id}`)) || 1;
  const [{ terms, closures }, plan] = await Promise.all([
    api('GET', `/api/classes/${c.id}/terms`), api('GET', `/api/classes/${c.id}/plan?term=${term}`)]);
  const cur = terms.find((x) => x.term === term) || {};
  const bySubject = new Map();
  for (const u of plan.units) bySubject.set(u.subject, [...(bySubject.get(u.subject) || []), u]);
  pane.innerHTML = html`
    <div class="row" role="tablist">${[1, 2, 3].map((k) => raw(html`<button class="btn ${k === term ? '' : 'ghost'} small"
      role="tab" aria-selected="${k === term}" data-term="${k}">${t('class.term', { n: k })}</button>`))}</div>
    <form class="card row" id="dates" style="margin-top:12px;align-items:end">
      <label><span class="small soft">${t('class.termStart')}</span><input type="date" name="start" required value="${cur.start || ''}"></label>
      <label><span class="small soft">${t('class.termEnd')}</span><input type="date" name="end" required value="${cur.end || ''}"></label>
      <button class="btn">${t('act.save')}</button><p class="err" role="alert" style="width:100%"></p></form>
    <details class="card"><summary>${t('class.closures')} (${closures.length})</summary>
      <div class="list">${closures.map((x) => raw(html`<div><div class="grow">${x.day} <span class="soft">${x.reason || ''}</span></div>
        <button class="btn ghost small" data-open="${x.day}">${t('act.remove')}</button></div>`))}</div>
      <form class="row" id="close" style="align-items:end">
        <label><span class="small soft">${t('class.day')}</span><input type="date" name="day" required></label>
        <label class="grow"><span class="small soft">${t('class.reason')}</span><input name="reason" maxlength="120"></label>
        <button class="btn ghost">${t('act.add')}</button></form></details>
    ${plan.needsDates ? raw(html`<p class="card empty">${t('class.needDates')}</p>`)
      : raw(html`<p class="small soft">${t('class.planLead', { days: plan.schoolDays })}</p>
      ${[...bySubject].map(([subject, units]) => raw(html`<div class="sec"><h2>${t(`subject.${subject}`)}</h2></div>
        <div class="card list">${units.map((u) => raw(html`<div>
          <div class="grow"><b>${u.title}</b>${u.periods ? raw(html` <span class="small soft">· ${t('class.periods', { n: u.periods })}</span>`) : ''}
            ${u.moved ? raw(html`<div class="small soft">${t('class.planned', { day: u.generated })} <button class="link" data-reset="${u.id}">${t('class.reset')}</button></div>`) : ''}</div>
          <input type="date" value="${u.day}" min="${plan.start}" max="${plan.end}" data-move="${u.id}" aria-label="${t('class.startDay')} ${u.title}"></div>`))}</div>`))}`)}`;
  pane.querySelectorAll('[data-term]').forEach((b) => (b.onclick = () => { sessionStorage.setItem(`term:${c.id}`, b.dataset.term); render(); }));
  const dates = pane.querySelector('#dates');
  dates.onsubmit = (ev) => {
    ev.preventDefault();
    busy(ev.submitter, async () => {
      await api('POST', `/api/classes/${c.id}/terms`, { term, start: dates.start.value, end: dates.end.value });
      render();
    }, dates.querySelector('.err'));
  };
  const close = pane.querySelector('#close');
  close.onsubmit = (ev) => {
    ev.preventDefault();
    busy(ev.submitter, async () => {
      await api('POST', `/api/classes/${c.id}/closures`, { day: close.day.value, reason: close.reason.value || null });
      render();
    });
  };
  pane.querySelectorAll('[data-open]').forEach((b) => (b.onclick = (ev) => busy(ev.currentTarget, async () => {
    await api('POST', `/api/classes/${c.id}/closures/${b.dataset.open}/remove`, {});
    render();
  })));
  pane.querySelectorAll('[data-move]').forEach((i) => (i.onchange = () => busy(i, async () => {
    if (!i.value) return;
    await api('POST', `/api/classes/${c.id}/plan`, { unitId: i.dataset.move, day: i.value });
    render();
  })));
  pane.querySelectorAll('[data-reset]').forEach((b) => (b.onclick = (ev) => busy(ev.currentTarget, async () => {
    await api('POST', `/api/classes/${c.id}/plan`, { unitId: b.dataset.reset, day: null });
    render();
  })));
}

async function recordTab({ c, pane }) {
  let from = monday(localDay());
  const draw = async () => {
    const to = addDays(from, 4);
    const r = await api('GET', `/api/classes/${c.id}/record?from=${from}&to=${to}`);
    const saved = new Map(r.entries.map((e) => [`${e.day}|${e.unitId}`, e]));
    const any = r.days.some((d) => d.units.length);
    pane.innerHTML = html`
      <div class="row no-print" style="align-items:end">
        <button class="btn ghost small" id="prev" aria-label="${t('class.prevWeek')}">‹</button>
        <label><span class="small soft">${t('class.week')}</span><input type="date" id="wk" value="${from}"></label>
        <button class="btn ghost small" id="next" aria-label="${t('class.nextWeek')}">›</button>
        <button class="btn ghost small" id="print">${t('act.print')}</button></div>
      <h2 class="print-only">${c.name} · ${t('class.tab.record')} · ${from} – ${to}</h2>
      ${any ? '' : raw(html`<p class="card empty">${t('class.noPlanWeek')}</p>`)}
      ${r.days.filter((d) => d.units.length).map((d) => raw(html`<div class="sec"><h2>${dayName(d.day)} ${d.day}</h2></div>
        <div class="card list">${d.units.map((u) => {
          const e = saved.get(`${d.day}|${u.id}`) || {};
          return raw(html`<div class="rec" data-day="${d.day}" data-unit="${u.id}">
            <div class="grow"><span class="small soft">${t(`subject.${u.subject}`)}</span><br><b>${u.title}</b>
              ${u.docId ? raw(html` <a class="small no-print" href="#/doc/${encodeURIComponent(u.docId)}/${u.fromPage}">${t('class.openBook')}</a>`) : ''}
              <input class="note" maxlength="500" value="${e.note || ''}" placeholder="${t('class.note')}" aria-label="${t('class.note')}"></div>
            <div class="seg" role="radiogroup" aria-label="${u.title}">${STATUS.map((s) => raw(html`<button type="button" role="radio"
              aria-checked="${e.status === s}" class="${s} ${e.status === s ? 'on' : ''}" data-s="${s}">${t(`rec.${s}`)}</button>`))}</div></div>`);
        })}</div>`))}`;
    const save = async (row, status) => {
      await api('POST', `/api/classes/${c.id}/record`, { day: row.dataset.day, unitId: row.dataset.unit, status, note: row.querySelector('.note').value || null });
      row.querySelectorAll('[data-s]').forEach((b) => { b.classList.toggle('on', b.dataset.s === status); b.setAttribute('aria-checked', b.dataset.s === status); });
      toast(t('act.saved'));
    };
    pane.querySelectorAll('.rec').forEach((row) => {
      row.querySelectorAll('[data-s]').forEach((b) => (b.onclick = () => busy(b, () => save(row, b.dataset.s))));
      row.querySelector('.note').onchange = () => {
        const on = row.querySelector('[data-s].on');
        if (on) busy(null, () => save(row, on.dataset.s));
      };
    });
    pane.querySelector('#prev').onclick = () => { from = addDays(from, -7); draw(); };
    pane.querySelector('#next').onclick = () => { from = addDays(from, 7); draw(); };
    pane.querySelector('#wk').onchange = (ev) => { if (ev.target.value) { from = monday(ev.target.value); draw(); } };
    pane.querySelector('#print').onclick = () => window.print();
  };
  await draw();
}

const dayName = (day) => new Date(`${day}T00:00:00Z`).toLocaleDateString(document.documentElement.lang || 'en', { weekday: 'long', timeZone: 'UTC' });

const ctext = (k) => (lang === 'si' ? k.textSi : k.textEn || k.textSi);

// NIE Essential Learning Competencies: one level per child; the class dot map uses the guide's colours.
async function competencyTab({ c, students, pane }) {
  const r = await api('GET', `/api/classes/${c.id}/competencies`);
  if (!r.competencies.length) {
    pane.innerHTML = html`<p class="card empty">${t('comp.noList')}</p>`;
    return;
  }
  const lv = new Map(r.levels.map((x) => [`${x.userId}|${x.competencyId}`, x.level]));
  let cur = sessionStorage.getItem(`comp:${c.id}`) || r.competencies[0].id;
  const draw = () => {
    const k = r.competencies.find((x) => x.id === cur) || r.competencies[0];
    pane.innerHTML = html`
      <label class="no-print"><span class="small soft">${t('comp.pick')}</span>
        <select id="pick">${r.competencies.map((x) => raw(html`<option value="${x.id}" ${x.id === k.id ? 'selected' : ''}>${x.num}. ${ctext(x)}</option>`))}</select></label>
      <div class="card list register no-print" style="margin-top:12px">${students.length ? students.map((s) => {
        const on = lv.get(`${s.id}|${k.id}`);
        return raw(html`<div><div class="grow"><b>${s.name}</b></div>
          <div class="seg" role="radiogroup" aria-label="${s.name}">${LEVELS.map((l) => raw(html`<button type="button" role="radio"
            aria-checked="${on === l}" class="lv-${l} ${on === l ? 'on' : ''}" data-u="${s.id}" data-l="${l}">${t(`comp.${l}`)}</button>`))}</div></div>`);
      }) : raw(html`<p class="empty">${t('class.noStudents')}</p>`)}</div>
      <div class="sec"><h2>${t('comp.map')}</h2><button class="btn ghost small no-print" id="print">${t('act.print')}</button></div>
      <p class="small">${LEVELS.slice().reverse().map((l) => raw(html`<span class="dot lv-${l}"></span> ${t(`comp.${l}`)} &nbsp; `))}</p>
      <div class="card scroll-x"><table class="reg dots-map"><thead><tr><th scope="col">${t('class.student')}</th>
        ${r.competencies.map((x) => raw(html`<th scope="col" title="${ctext(x)}">${x.num}</th>`))}
        <th scope="col">${t('comp.proficient')}</th></tr></thead>
        <tbody>${students.map((s) => raw(html`<tr><th scope="row">${s.name}</th>${r.competencies.map((x) => {
          const l = lv.get(`${s.id}|${x.id}`);
          return raw(html`<td>${l ? raw(html`<span class="dot lv-${l}" title="${x.num}: ${t(`comp.${l}`)}" aria-label="${x.num}: ${t(`comp.${l}`)}"></span>`) : ''}</td>`);
        })}<td>${r.competencies.filter((x) => lv.get(`${s.id}|${x.id}`) === 'proficient').length}/${r.competencies.length}</td></tr>`))}</tbody></table></div>`;
    pane.querySelector('#pick').onchange = (ev) => { cur = ev.target.value; sessionStorage.setItem(`comp:${c.id}`, cur); draw(); };
    pane.querySelector('#print').onclick = () => window.print();
    pane.querySelectorAll('[data-l]').forEach((b) => (b.onclick = () => busy(b, async () => {
      const u = Number(b.dataset.u), was = lv.get(`${u}|${k.id}`);
      const level = was === b.dataset.l ? null : b.dataset.l; // tap again to clear
      await api('POST', `/api/classes/${c.id}/competencies`, { userId: u, competencyId: k.id, level });
      if (level) lv.set(`${u}|${k.id}`, level); else lv.delete(`${u}|${k.id}`);
      draw();
    })));
  };
  draw();
}

async function marksTab({ c, students, pane, render }) {
  const term = Number(sessionStorage.getItem(`term:${c.id}`)) || 1;
  const r = await api('GET', `/api/classes/${c.id}/marks?term=${term}`);
  const mk = new Map(r.marks.map((x) => [`${x.userId}|${x.subject}`, x.mark]));
  const cm = new Map(r.comments.map((x) => [x.userId, x.comment]));
  pane.innerHTML = html`
    <div class="row" role="tablist">${[1, 2, 3].map((k) => raw(html`<button class="btn ${k === term ? '' : 'ghost'} small"
      role="tab" aria-selected="${k === term}" data-term="${k}">${t('class.term', { n: k })}</button>`))}</div>
    <p class="small soft">${t('marks.lead')}</p>
    <div class="card scroll-x"><table class="reg marks"><thead><tr><th scope="col">${t('class.student')}</th>
      ${r.subjects.map((sub) => raw(html`<th scope="col">${t(`subject.${sub}`)}</th>`))}<th scope="col">${t('marks.avg')}</th></tr></thead>
      <tbody>${students.map((s) => {
        const got = r.subjects.map((sub) => mk.get(`${s.id}|${sub}`)).filter((m) => m != null);
        return raw(html`<tr><th scope="row"><a href="#/report/${s.id}/${c.id}/${term}">${s.name}</a></th>${r.subjects.map((sub) => raw(html`<td>
          <input type="number" min="0" max="100" inputmode="numeric" value="${mk.get(`${s.id}|${sub}`) ?? ''}" data-u="${s.id}" data-sub="${sub}"
            aria-label="${s.name} ${t(`subject.${sub}`)}"></td>`))}
          <td>${got.length ? Math.round(got.reduce((a, b) => a + b, 0) / got.length) : '-'}</td></tr>`);
      })}</tbody></table></div>
    <div class="sec"><h2>${t('marks.comments')}</h2></div>
    <div class="card list">${students.map((s) => raw(html`<div class="rec"><div class="grow"><b>${s.name}</b>
      <textarea class="note" rows="2" maxlength="600" data-cu="${s.id}" aria-label="${t('marks.comment')} ${s.name}">${cm.get(s.id) || ''}</textarea></div></div>`))}</div>`;
  pane.querySelectorAll('[data-term]').forEach((b) => (b.onclick = () => { sessionStorage.setItem(`term:${c.id}`, b.dataset.term); render(); }));
  pane.querySelectorAll('[data-sub]').forEach((i) => (i.onchange = () => busy(null, async () => {
    const v = i.value === '' ? null : Number(i.value);
    if (v != null && !(Number.isInteger(v) && v >= 0 && v <= 100)) { i.value = ''; return toast(t('marks.bad')); }
    await api('POST', `/api/classes/${c.id}/marks`, { term, userId: Number(i.dataset.u), subject: i.dataset.sub, mark: v });
    toast(t('act.saved'));
  })));
  pane.querySelectorAll('[data-cu]').forEach((a) => (a.onchange = () => busy(null, async () => {
    await api('POST', `/api/classes/${c.id}/comments`, { term, userId: Number(a.dataset.cu), comment: a.value });
    toast(t('act.saved'));
  })));
}

// Auto groups: random or mixed by progress; a child can be moved by hand.
async function groupsTab({ c, students, pane }) {
  let r = await api('GET', `/api/classes/${c.id}/groups`);
  let mode = r.mode || 'mixed';
  let size = 4;
  const draw = () => {
    pane.innerHTML = html`
      <form class="card row no-print" id="mk" style="align-items:end">
        <label><span class="small soft">${t('grp.size')}</span>
          <select name="size">${[2, 3, 4, 5, 6, 7, 8].map((k) => raw(html`<option ${k === size ? 'selected' : ''}>${k}</option>`))}</select></label>
        <div class="seg" role="radiogroup" aria-label="${t('grp.how')}">${['mixed', 'random'].map((m) => raw(html`<button type="button" role="radio"
          aria-checked="${m === mode}" class="${m === mode ? 'on' : ''}" data-mode="${m}">${t(`grp.${m}`)}</button>`))}</div>
        <button class="btn" ${students.length ? '' : 'disabled'}>${t(r.groups.length ? 'grp.remake' : 'grp.make')}</button>
        <p class="small soft" style="width:100%;margin:0">${t(mode === 'mixed' ? 'grp.mixedHint' : 'grp.randomHint')}</p>
        <p class="err" role="alert" style="width:100%"></p></form>
      ${r.groups.length ? raw(html`<div class="sec"><h2>${t('grp.title', { n: r.groups.length })}</h2>
        <button class="btn ghost small no-print" id="print">${t('act.print')}</button></div>
        <h2 class="print-only">${c.name} · ${t('class.tab.groups')}</h2>
        <div class="grid">${r.groups.map((g) => raw(html`<article class="card grp"><h3 style="margin-top:0">${t('grp.n', { n: g.num })}</h3>
          <div class="list">${g.members.map((m) => raw(html`<div><div class="grow">${m.name}</div>
            <select class="no-print" data-move="${m.id}" aria-label="${t('grp.moveTo')} ${m.name}">${r.groups.map((o) => raw(html`<option value="${o.id}"
              ${o.id === g.id ? 'selected' : ''}>${t('grp.n', { n: o.num })}</option>`))}</select></div>`))}</div></article>`))}</div>`)
        : raw(html`<p class="card empty">${t(students.length ? 'grp.none' : 'class.noStudents')}</p>`)}`;
    pane.querySelectorAll('[data-mode]').forEach((b) => (b.onclick = () => { mode = b.dataset.mode; draw(); }));
    const f = pane.querySelector('#mk');
    f.onsubmit = (ev) => {
      ev.preventDefault();
      if (r.groups.length && !confirm(t('grp.replace'))) return;
      busy(ev.submitter, async () => {
        size = Number(f.size.value);
        r = await api('POST', `/api/classes/${c.id}/groups`, { size, mode });
        draw();
      }, f.querySelector('.err'));
    };
    pane.querySelector('#print')?.addEventListener('click', () => window.print());
    pane.querySelectorAll('[data-move]').forEach((sel) => (sel.onchange = () => busy(null, async () => {
      r = await api('POST', `/api/classes/${c.id}/groups/move`, { userId: Number(sel.dataset.move), groupId: Number(sel.value) });
      draw();
      toast(t('act.saved'));
    })));
  };
  draw();
}

const pick = (p, k) => (lang === 'si' ? p[`${k}Si`] : p[`${k}En`]);

// Group tasks: a starter practical or the teacher's own; done, partly or not per group.
async function tasksTab({ c, pane }) {
  const [g, list, starters] = await Promise.all([api('GET', `/api/classes/${c.id}/groups`), api('GET', `/api/classes/${c.id}/tasks`),
    api('GET', `/api/practicals?grade=${c.grade}`)]);
  if (!g.groups.length) {
    pane.innerHTML = html`<div class="card empty"><p>${t('task.needGroups')}</p><a class="btn" href="#/class/${c.id}/groups">${t('class.tab.groups')}</a></div>`;
    return;
  }
  let r = list;
  let own = false;
  const draw = () => {
    const st = new Map(r.status.map((x) => [`${x.taskId}|${x.groupId}`, x.status]));
    pane.innerHTML = html`
      <details class="card no-print" ${r.tasks.length ? '' : 'open'}><summary><b>${t('task.add')}</b></summary>
        <div class="seg" role="radiogroup" style="margin:12px 0">${[false, true].map((o) => raw(html`<button type="button" role="radio"
          aria-checked="${o === own}" class="${o === own ? 'on' : ''}" data-own="${o}">${t(o ? 'task.own' : 'task.fromList')}</button>`))}</div>
        <form id="tf">${own ? raw(html`
          <div class="field"><label for="tt">${t('task.title')}</label><input id="tt" name="title" maxlength="120" required></div>
          <div class="field"><label for="tk">${t('task.kind')}</label><select id="tk" name="kind">
            <option value="practical">${t('task.kind.practical')}</option><option value="assignment">${t('task.kind.assignment')}</option></select></div>
          <div class="field"><label for="tm">${t('task.materials')}</label><input id="tm" name="materials" maxlength="600"></div>
          <div class="field"><label for="ts">${t('task.steps')}</label><textarea id="ts" name="steps" rows="4" maxlength="2000"></textarea>
            <div class="hint">${t('task.stepsHint')}</div></div>`)
        : starters.practicals.length ? raw(html`<div class="field"><label for="tp">${t('task.pick')}</label>
          <select id="tp" name="practicalId">${starters.practicals.map((p) => raw(html`<option value="${p.id}">${pick(p, 'title')} · ${t(`subject.${p.subject}`)}${
            p.kind === 'assignment' ? ` · ${t('task.kind.assignment')}` : ''}</option>`))}</select></div><div id="pv" class="small soft"></div>`)
        : raw(html`<p class="small soft">${t('task.noStarters')}</p>`)}
          <div class="field"><label for="td">${t('task.due')}</label><input id="td" type="date" name="due"></div>
          <p class="err" role="alert"></p><button class="btn">${t('act.add')}</button></form></details>
      ${r.tasks.length ? '' : raw(html`<p class="card empty">${t('task.none')}</p>`)}
      ${r.tasks.map((k) => raw(html`<article class="card task">
        <div class="row"><span class="chip">${t(`task.kind.${k.kind}`)}</span><h3 class="grow" style="margin:0">${k.title}</h3>
          <button class="btn ghost small no-print" data-del="${k.id}">${t('act.remove')}</button></div>
        ${k.due ? raw(html`<p class="small soft">${t('task.dueOn', { d: k.due })}</p>`) : ''}
        ${k.materials ? raw(html`<p class="small"><b>${t('task.materials')}:</b> ${k.materials}</p>`) : ''}
        ${k.steps ? raw(html`<ol>${k.steps.split('\n').filter(Boolean).map((x) => raw(html`<li>${x}</li>`))}</ol>`) : ''}
        <div class="list register">${g.groups.map((gr) => {
          const on = st.get(`${k.id}|${gr.id}`);
          return raw(html`<div><div class="grow"><b>${t('grp.n', { n: gr.num })}</b> <span class="small soft">${gr.members.map((m) => m.name).join(', ')}</span></div>
            <div class="seg" role="radiogroup" aria-label="${t('grp.n', { n: gr.num })}">${['done', 'partly', 'not'].map((x) => raw(html`<button type="button" role="radio"
              aria-checked="${on === x}" class="${x} ${on === x ? 'on' : ''}" data-t="${k.id}" data-g="${gr.id}" data-s="${x}">${t(`rec.${x}`)}</button>`))}</div></div>`);
        })}</div></article>`))}
      ${r.tasks.length ? raw(html`<button class="btn ghost small no-print" id="print">${t('act.print')}</button>`) : ''}`;
    pane.querySelectorAll('[data-own]').forEach((b) => (b.onclick = () => { own = b.dataset.own === 'true'; draw(); pane.querySelector('details').open = true; }));
    const f = pane.querySelector('#tf');
    const pv = pane.querySelector('#pv');
    const show = () => {
      const p = starters.practicals.find((x) => x.id === f.practicalId?.value);
      if (pv && p) pv.innerHTML = html`<p>${t('task.unit')}: ${lang === 'si' ? p.unitTitle : p.unitTitleEn || p.unitTitle}</p>
        <p><b>${t('task.materials')}:</b> ${pick(p, 'materials')}</p><ol>${pick(p, 'steps').split('\n').map((x) => raw(html`<li>${x}</li>`))}</ol>`;
    };
    if (f.practicalId) { f.practicalId.onchange = show; show(); }
    f.onsubmit = (ev) => {
      ev.preventDefault();
      const d = formData(f);
      busy(ev.submitter, async () => {
        r = await api('POST', `/api/classes/${c.id}/tasks`, own ? { title: d.title, kind: d.kind, materials: d.materials, steps: d.steps, due: d.due }
          : { practicalId: d.practicalId, due: d.due });
        draw();
        toast(t('act.saved'));
      }, f.querySelector('.err'));
    };
    pane.querySelectorAll('[data-s]').forEach((b) => (b.onclick = () => busy(b, async () => {
      const key = `${b.dataset.t}|${b.dataset.g}`;
      const status = st.get(key) === b.dataset.s ? null : b.dataset.s; // tap again to clear
      await api('POST', `/api/classes/${c.id}/tasks/${b.dataset.t}/status`, { groupId: Number(b.dataset.g), status });
      r.status = r.status.filter((x) => `${x.taskId}|${x.groupId}` !== key);
      if (status) r.status.push({ taskId: Number(b.dataset.t), groupId: Number(b.dataset.g), status });
      draw();
    })));
    pane.querySelectorAll('[data-del]').forEach((b) => (b.onclick = () => {
      if (!confirm(t('task.delConfirm'))) return;
      busy(b, async () => { r = await api('DELETE', `/api/classes/${c.id}/tasks/${b.dataset.del}`); draw(); });
    }));
    pane.querySelector('#print')?.addEventListener('click', () => window.print());
  };
  draw();
}
