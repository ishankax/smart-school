// Board mode (#/smartboard[/<unitId>]): a unit's lesson full screen on a smart board, Android panel, Windows board
// or projector. Touch, pen, mouse, keyboard and presenter clickers all work. The lesson loads once, so a weak school
// connection does not stop the class. Design: docs/2026-12-12-smart-board-design.md.
import { api } from '../api.js';
import { t, lang } from '../i18n.js';
import { html, raw, icon, toast, busy, bySubject, subjectIcon } from '../ui.js';
import { renderTasks, loadPics } from '../activities/index.js';
import { labsForUnit, labName } from '../labs/index.js';
import { countdown } from './tools.js';
import { boardScreens, keyAction, move, pickName, nextMark, quizQuestions, tally } from '../smartboard/logic.js';
import { label, questionHtml } from '../smartboard/quizview.js';
import { joinRoom } from '../smartboard/room.js';

const FILES = 'https://files.eschool.edu.lk';
const PENS = ['#111827', '#dc2626', '#2563eb', '#16a34a', '#f59e0b', '#ffffff'];
const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem(`sb.${k}`)) ?? d; } catch { return d; } },
  set: (k, v) => localStorage.setItem(`sb.${k}`, JSON.stringify(v)),
};
let onKey = null, onResize = null, lock = null, offs = [];
const localDay = (d = new Date()) => d.toLocaleDateString('en-CA', { timeZone: 'Asia/Colombo' });

// Undo everything the player set up on document and window: on the next board view, and when leaving board mode.
function leave() {
  if (onKey) document.removeEventListener('keydown', onKey);
  if (onResize) removeEventListener('resize', onResize);
  onKey = onResize = null;
  lock?.release().catch(() => {});
  lock = null;
  offs.forEach((f) => f());
  offs = [];
}
addEventListener('hashchange', () => { if (!location.hash.startsWith('#/smartboard')) leave(); });

export default async function smartboard(ctx) {
  const { main, args } = ctx;
  leave();
  document.documentElement.classList.toggle('sb-hc', !!store.get('hc', false));
  document.documentElement.style.setProperty('--sb-scale', store.get('scale', 1));
  if (!args[0]) return home(ctx);
  return player(ctx, args[0]);
}

// Picker: class (for names and roll call), grade, language, subject, unit. Big targets for a finger on a board.
async function home({ main, args, state, go }) {
  const classes = (await api('GET', '/api/classes').catch(() => ({ classes: [] }))).classes || [];
  const grade = Number(store.get('grade', state.me.user.grade || 1)) || 1;
  const tl = store.get('lang', state.me.user.lang || lang);
  const tree = await api('GET', `/api/curriculum?grade=${grade}&lang=${tl}`);
  tree.syllabi.sort(bySubject);
  const sy = tree.syllabi.find((y) => y.id === store.get('syllabus')) || tree.syllabi[0];
  const klass = store.get('class', '');
  main.innerHTML = html`<div class="sb sb-home">
    <div class="row sb-head"><h1>${icon.star}${t('sb.title')}</h1>
      <a class="btn ghost" href="#/">${icon.home}${t('sb.exit')}</a></div>
    <div class="row">
      <label>${t('sb.class')} <select id="cls"><option value="">${t('sb.noClass')}</option>${classes.map((c) =>
        raw(html`<option value="${c.id}" ${raw(String(c.id) === String(klass) ? 'selected' : '')}>${c.name}</option>`))}</select></label>
      <select id="lg" aria-label="${t('lib.lang')}">${['si', 'en', 'ta'].map((l) =>
        raw(html`<option value="${l}" ${raw(l === tl ? 'selected' : '')}>${t(`lang.${l}`)}</option>`))}</select></div>
    <div class="row sb-grades" role="group" aria-label="${t('lib.grade')}">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].map((g) =>
      raw(html`<button type="button" class="btn ${g === grade ? '' : 'ghost'}" data-g="${g}" aria-pressed="${g === grade}">${g}</button>`))}</div>
    <div class="row sb-subjects">${tree.syllabi.map((y) => raw(html`<button type="button" class="btn ${y === sy ? '' : 'ghost'}" data-sy="${y.id}"
      aria-pressed="${y === sy}">${subjectIcon(y.subject)}${t(`subject.${y.subject}`)}</button>`))}</div>
    <div class="sb-units">${sy ? sy.units.map((u) => raw(html`<a class="card sb-unit" href="#/smartboard/${encodeURIComponent(u.id)}">
      <b>${u.ord}.</b> ${u.title}</a>`)) : raw(html`<p class="card empty">${t('cur.none')}</p>`)}</div></div>`;
  const redo = () => go('#/smartboard');
  main.querySelector('#cls').onchange = (e) => store.set('class', e.target.value);
  main.querySelector('#lg').onchange = (e) => { store.set('lang', e.target.value); redo(); };
  main.querySelectorAll('[data-g]').forEach((b) => (b.onclick = () => { store.set('grade', Number(b.dataset.g)); store.set('syllabus', ''); redo(); }));
  main.querySelectorAll('[data-sy]').forEach((b) => (b.onclick = () => { store.set('syllabus', b.dataset.sy); redo(); }));
  void args;
}

async function player(ctx, unitId) {
  const { main, state, go } = ctx;
  const d = await api('GET', `/api/units/${encodeURIComponent(unitId)}/lessons`);
  let tl = store.get('lang', d.unit.lang || lang);
  if (!d.lessons.some((x) => x.lang === tl)) tl = d.unit.lang;
  const labs = labsForUnit(unitId);
  const hasVideo = await fetch(`${FILES}/videos/${encodeURIComponent(unitId)}/video.mp4`, { method: 'HEAD', signal: AbortSignal.timeout(4000) })
    .then((r) => r.ok).catch(() => false);
  const pics = await loadPics();
  let screens = boardScreens(d, tl, labs, hasVideo);
  let at = Math.min(Number(store.get(`at.${unitId}`, 0)) || 0, screens.length - 1); // resume after a break
  const ink = new Map(); // screen index (or 'wb<page>' on the whiteboard) -> strokes, so drawings stay with their page
  // Whiteboard: blank, lined or squared pages, kept per class on this board so the next lesson can pick them up.
  let wb = null; // { page, pages, bg }
  const wbKey = () => `wb.${store.get('class', '') || 'none'}`;
  const key = () => (wb ? `wb${wb.page}` : at);
  function saveWb() {
    if (!wb) return;
    const r3 = (v) => Math.round(v * 1000) / 1000;
    const pages = Array.from({ length: wb.pages }, (_, k) => (ink.get(`wb${k}`) || []).map((st) => ({ ...st, pts: st.pts.map(([x, y, q]) => [r3(x), r3(y), r3(q)]) })));
    try { store.set(wbKey(), { bg: wb.bg, pages }); } catch { toast(t('sb.wbFull')); }
  }
  let drawing = false, pen = store.get('pen', PENS[1]), size = store.get('size', 6), erase = false;

  main.innerHTML = html`<div class="sb sb-play">
    <div class="sb-stage" id="stage" aria-live="polite"></div>
    <div class="sb-quiz" id="quiz" hidden></div>
    <div class="sb-wb-bar row" id="wbbar" hidden></div>
    <canvas class="sb-ink" id="ink" aria-hidden="true"></canvas>
    <div class="sb-panel card" id="panel" hidden></div>
    <div class="sb-blank" id="blank" hidden></div>
    <nav class="sb-bar" aria-label="${t('sb.tools')}">
      <button type="button" class="btn ghost" data-a="prev" aria-label="${t('lesson.prev')}">${icon.left}</button>
      <span class="sb-count" id="count"></span>
      <button type="button" class="btn" data-a="next" aria-label="${t('lesson.nextStep')}">${icon.right}</button>
      <span class="sb-gap"></span>
      <button type="button" class="btn ghost" data-p="draw" aria-pressed="false">${t('sb.draw')}</button>
      <button type="button" class="btn ghost" data-p="timer">${t('tools.timer')}</button>
      <button type="button" class="btn ghost" data-p="names">${t('sb.names')}</button>
      <button type="button" class="btn ghost" data-p="roll">${t('sb.roll')}</button>
      <button type="button" class="btn ghost" data-p="remote">${t('sb.remote')}</button>
      <button type="button" class="btn ghost" data-a="quiz">${t('sb.quiz')}</button>
      <button type="button" class="btn ghost" data-a="wb" aria-pressed="false">${t('sb.whiteboard')}</button>
      <a class="btn ghost" href="#/sheet/${encodeURIComponent(unitId)}/${tl}" target="_blank" rel="noopener">${t('sheet.open')}</a>
      <button type="button" class="btn ghost" data-a="smaller" aria-label="${t('sb.smaller')}">A−</button>
      <button type="button" class="btn ghost" data-a="bigger" aria-label="${t('sb.bigger')}">A+</button>
      <select id="lg" aria-label="${t('lib.lang')}">${['si', 'en', 'ta'].filter((l) => d.lessons.some((x) => x.lang === l) || l === tl).map((l) =>
        raw(html`<option value="${l}" ${raw(l === tl ? 'selected' : '')}>${t(`lang.${l}`)}</option>`))}</select>
      <button type="button" class="btn ghost" data-a="hc" aria-pressed="${!!store.get('hc', false)}">${t('sb.contrast')}</button>
      <button type="button" class="btn ghost" data-a="blank">${t('sb.blank')}</button>
      <button type="button" class="btn ghost" data-a="full">${t('sb.full')}</button>
      <button type="button" class="btn ghost" data-a="exit">${t('sb.exit')}</button>
    </nav></div>`;
  const $ = (s) => main.querySelector(s);
  const stage = $('#stage'), canvas = $('#ink'), panel = $('#panel'), blank = $('#blank');

  function paras(body, lines = false) {
    return String(body || '').replace(/\n+(?=# )/g, '\n\n').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean).map((p) => {
      const m = p.match(/^#\s+(.*)(?:\n([\s\S]*))?$/);
      const block = (x) => {
        const l = x.split('\n').map((y) => y.trim()).filter(Boolean);
        return lines && l.length > 1 ? html`<ol>${raw(l.map((y) => html`<li>${y}</li>`).join(''))}</ol>` : html`<p>${x}</p>`;
      };
      return m ? html`<h2>${m[1]}</h2>${m[2] ? raw(block(m[2].trim())) : ''}` : block(p);
    }).join('');
  }
  const yt = (id) => html`<div class="video"><iframe src="https://www.youtube-nocookie.com/embed/${id}?rel=0" title="${d.unit.title}"
    allow="encrypted-media; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div>`;

  function show() {
    if (wb) return showWb();
    const s = screens[at];
    $('#count').textContent = t('lesson.step', { n: at + 1, m: screens.length });
    store.set(`at.${unitId}`, at);
    report();
    const v = `${FILES}/videos/${encodeURIComponent(unitId)}`;
    stage.innerHTML = {
      title: () => html`<div class="sb-title"><p class="soft">${t('lib.grade')} ${d.unit.grade} · ${t(`subject.${d.unit.subject}`)}</p>
        <h1>${d.unit.ord}. ${d.unit.title}</h1>${d.unit.titleEn && tl !== 'en' ? raw(html`<p class="soft">${d.unit.titleEn}</p>`) : ''}</div>`,
      intro: () => html`<h2 class="sb-kicker">${t('lesson.intro')}</h2>${s.lesson.video ? raw(yt(s.lesson.video)) : ''}<div class="lesson-text">${raw(paras(s.lesson.body))}</div>`,
      video: () => html`<video class="sb-video" controls preload="metadata" crossorigin="anonymous" poster="${v}/thumb.jpg" src="${v}/video.mp4">
        ${raw(['si', 'en', 'ta'].map((l) => html`<track kind="subtitles" srclang="${l}" label="${t(`lang.${l}`)}" src="${v}/${l}.vtt" ${raw(l === tl ? 'default' : '')}>`).join(''))}</video>`,
      yt: () => yt(s.id),
      step: () => html`<div class="lesson-text">${raw(s.text.map((p) => paras(p)).join(''))}</div><div class="act-box"></div>`,
      activity: () => html`<h2 class="sb-kicker">${t('lesson.activity')}</h2><div class="act-box"></div>`,
      practical: () => html`<h2 class="sb-kicker">${t('lesson.practical')}</h2>${s.lesson.video ? raw(yt(s.lesson.video)) : ''}<div class="lesson-text">${raw(paras(s.lesson.body, true))}</div>`,
      labs: () => html`<h2 class="sb-kicker">${t('lesson.labs')}</h2><div class="row">${s.labs.map((l) =>
        raw(html`<button type="button" class="btn accent" data-lab="${l.id}">${labName(t, l)}</button>`))}</div><div class="card lab" id="lab"></div>`,
      end: () => html`<div class="sb-title"><h1>${icon.star}${t('sb.done')}</h1>
        <div class="row" style="justify-content:center"><button type="button" class="btn" data-a="first">${t('sb.again')}</button>
        <a class="btn ghost" href="#/smartboard">${t('sb.other')}</a></div></div>`,
    }[s.type]();
    const qs = s.tasks || s.checks;
    if (qs?.length) renderTasks(stage.querySelector('.act-box'), qs, { t, lang: tl, pics, reveal: true });
    stage.querySelectorAll('[data-lab]').forEach((b) => (b.onclick = async () => {
      const lab = s.labs.find((x) => x.id === b.dataset.lab);
      const mod = await import(`../labs/${lab.phet ? 'phet' : lab.id}.js`);
      mod.default(stage.querySelector('#lab'), { t, lang: tl, child: false, lab });
    }));
    stage.querySelectorAll('[data-a]').forEach((b) => (b.onclick = () => act(b.dataset.a)));
    stage.scrollTop = 0;
    redraw();
  }

  function showWb() {
    $('#count').textContent = t('sb.page', { n: wb.page + 1, m: wb.pages });
    const bar = $('#wbbar');
    bar.hidden = false;
    stage.innerHTML = '';
    bar.innerHTML = html`${['blank', 'lines', 'grid'].map((b) => raw(html`<button type="button" class="btn small ${b === wb.bg ? '' : 'ghost'}"
        data-bg="${b}" aria-pressed="${b === wb.bg}">${t(`sb.wb.${b}`)}</button>`))}
      <button type="button" class="btn small ghost" data-wb="add">${icon.plus}${t('sb.addPage')}</button>
      <button type="button" class="btn small ghost" data-wb="png">${t('sb.savePic')}</button>
      <button type="button" class="btn small" data-wb="close">${t('sb.backLesson')}</button>`;
    stage.className = `sb-stage sb-wb-${wb.bg}`;
    bar.querySelectorAll('[data-bg]').forEach((b) => (b.onclick = () => { wb.bg = b.dataset.bg; saveWb(); showWb(); }));
    bar.querySelector('[data-wb="add"]').onclick = () => { wb.pages++; wb.page = wb.pages - 1; saveWb(); showWb(); };
    bar.querySelector('[data-wb="png"]').onclick = savePicture;
    bar.querySelector('[data-wb="close"]').onclick = () => toggleWb();
    redraw();
  }
  function toggleWb() {
    if (wb) {
      saveWb();
      wb = null;
      stage.className = 'sb-stage';
      $('#wbbar').hidden = true;
      if (open === 'draw') toggle('draw');
    } else {
      const saved = store.get(wbKey(), null);
      wb = { page: 0, pages: Math.max(1, saved?.pages?.length || 1), bg: saved?.bg || 'lines' };
      (saved?.pages || []).forEach((st, k) => ink.set(`wb${k}`, st));
      if (open !== 'draw') toggle('draw');
    }
    main.querySelector('[data-a="wb"]').setAttribute('aria-pressed', String(!!wb));
    show();
  }
  // The page as a picture: white, its ruling, and the ink, for sharing with the class group or printing.
  function savePicture() {
    const c = document.createElement('canvas');
    c.width = canvas.width; c.height = canvas.height;
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    g.strokeStyle = '#cbd5e1'; g.lineWidth = Math.max(1, c.height / 600);
    const step = c.height / 12;
    for (let y = step; wb.bg !== 'blank' && y < c.height; y += step) { g.beginPath(); g.moveTo(0, y); g.lineTo(c.width, y); g.stroke(); }
    for (let x = step; wb.bg === 'grid' && x < c.width; x += step) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, c.height); g.stroke(); }
    g.drawImage(canvas, 0, 0);
    const a = document.createElement('a');
    a.href = c.toDataURL('image/png');
    a.download = `whiteboard-${localDay()}-${wb.page + 1}.png`;
    a.click();
  }

  // Drawing layer: strokes in 0..1 coordinates so they survive a resize; a pen on the board wins over the palm.
  const cx = canvas.getContext('2d');
  let cur = null, lastPen = 0;
  function fit() {
    const r = canvas.getBoundingClientRect(), k = devicePixelRatio || 1;
    canvas.width = Math.round(r.width * k); canvas.height = Math.round(r.height * k);
    redraw();
  }
  function stroke(st) {
    const W = canvas.width, H = canvas.height, k = devicePixelRatio || 1;
    cx.globalCompositeOperation = st.erase ? 'destination-out' : 'source-over';
    cx.strokeStyle = st.color; cx.lineCap = cx.lineJoin = 'round';
    for (let i = 1; i < st.pts.length; i++) {
      const [x0, y0] = st.pts[i - 1], [x1, y1, p] = st.pts[i];
      cx.lineWidth = st.size * k * (st.erase ? 4 : 0.5 + (p || 0.5));
      cx.beginPath(); cx.moveTo(x0 * W, y0 * H); cx.lineTo(x1 * W, y1 * H); cx.stroke();
    }
  }
  function redraw() {
    cx.clearRect(0, 0, canvas.width, canvas.height);
    (ink.get(key()) || []).forEach(stroke);
  }
  const pt = (e) => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, e.pressure || 0.5]; };
  canvas.onpointerdown = (e) => {
    if (!drawing) return;
    if (e.pointerType === 'pen') lastPen = Date.now();
    else if (e.pointerType === 'touch' && Date.now() - lastPen < 3000) return;
    canvas.setPointerCapture(e.pointerId);
    cur = { color: pen, size, erase, pts: [pt(e)] };
    ink.set(key(), [...(ink.get(key()) || []), cur]);
  };
  canvas.onpointermove = (e) => { if (!cur) return; cur.pts.push(pt(e)); stroke({ ...cur, pts: cur.pts.slice(-2) }); };
  canvas.onpointerup = canvas.onpointercancel = () => { if (cur) saveWb(); cur = null; };
  onResize = fit;
  addEventListener('resize', fit);

  const panels = {
    draw: () => {
      panel.innerHTML = html`<div class="row">${PENS.map((c) => raw(html`<button type="button" class="sb-swatch" style="background:${c}" data-pen="${c}"
          aria-label="${c}" aria-pressed="${c === pen && !erase}"></button>`))}
        ${[3, 6, 12].map((z) => raw(html`<button type="button" class="btn small ${z === size ? '' : 'ghost'}" data-size="${z}">${z === 3 ? 'S' : z === 6 ? 'M' : 'L'}</button>`))}
        <button type="button" class="btn small ${erase ? '' : 'ghost'}" data-erase>${t('sb.eraser')}</button>
        <button type="button" class="btn small ghost" data-undo>${t('sb.undo')}</button>
        <button type="button" class="btn small ghost" data-clear>${t('sb.clear')}</button></div>`;
      panel.querySelectorAll('[data-pen]').forEach((b) => (b.onclick = () => { pen = b.dataset.pen; erase = false; store.set('pen', pen); panels.draw(); }));
      panel.querySelectorAll('[data-size]').forEach((b) => (b.onclick = () => { size = Number(b.dataset.size); store.set('size', size); panels.draw(); }));
      panel.querySelector('[data-erase]').onclick = () => { erase = !erase; panels.draw(); };
      panel.querySelector('[data-undo]').onclick = () => { ink.set(key(), (ink.get(key()) || []).slice(0, -1)); redraw(); saveWb(); };
      panel.querySelector('[data-clear]').onclick = () => { ink.set(key(), []); redraw(); saveWb(); };
    },
    timer: () => { panel.innerHTML = '<div id="tm"></div>'; countdown(panel.querySelector('#tm'), [1, 2, 3, 5, 10]); },
    names: async () => {
      const names = await roster().then((r) => r.map((x) => x.name));
      const list = names.length ? names : Array.from({ length: store.get('count', 30) }, (_, i) => String(i + 1));
      let used = store.get(`used.${store.get('class', '')}`, []);
      panel.innerHTML = html`<div class="sb-pick" id="pk">?</div>
        <div class="row"><button type="button" class="btn" id="go">${t('sb.pick')}</button>
        ${names.length ? '' : raw(html`<label>${t('sb.howMany')} <input id="n" type="number" min="2" max="80" value="${list.length}" style="width:6em"></label>`)}</div>`;
      panel.querySelector('#n')?.addEventListener('change', (e) => { store.set('count', Number(e.target.value) || 30); panels.names(); });
      panel.querySelector('#go').onclick = () => {
        let name; [name, used] = pickName(list, used);
        store.set(`used.${store.get('class', '')}`, used);
        panel.querySelector('#pk').textContent = name;
        report({ name });
      };
    },
    remote: async () => {
      const code = await ensureRoom(panel);
      if (!code) return;
      panel.innerHTML = html`<div class="sb-remote"><div class="sb-qr">${raw(await qrSvg(`${location.origin}/#/remote/${code}`))}</div>
        <div><p>${t('sb.remoteHow')}</p><p class="sb-code">${code.slice(0, 3)} ${code.slice(3)}</p>
        <p class="small soft">${location.host}/#/remote</p><p class="small" id="link">${t(`sb.link.${linkState}`)}</p></div></div>`;
    },
    roll: async () => {
      const id = store.get('class', '');
      if (!id) { panel.innerHTML = html`<p>${t('sb.pickClass')}</p><a class="btn" href="#/smartboard">${t('sb.other')}</a>`; return; }
      const students = await roster();
      const day = localDay();
      const r = await api('GET', `/api/classes/${id}/attendance?day=${day}`);
      const mark = new Map(r.marks.map((m) => [m.userId, m.status]));
      const draw = () => {
        panel.innerHTML = html`<div class="sb-roll">${students.map((s) => raw(html`<button type="button" class="sb-kid ${mark.get(s.id) || ''}" data-u="${s.id}"
            ${r.markable ? '' : 'disabled'}><b>${s.name}</b><span>${mark.has(s.id) ? t(`att.${mark.get(s.id)}`) : '·'}</span></button>`))}</div>
          <div class="row"><button type="button" class="btn ghost" id="all" ${r.markable ? '' : 'disabled'}>${t('class.allPresent')}</button>
          <button type="button" class="btn" id="save" ${r.markable ? '' : 'disabled'}>${t('act.save')}</button>
          <span class="small soft">${t('class.marked', { n: mark.size, total: students.length })}</span></div>`;
        panel.querySelectorAll('[data-u]').forEach((b) => (b.onclick = () => { const u = Number(b.dataset.u); mark.set(u, nextMark(mark.get(u))); draw(); }));
        panel.querySelector('#all').onclick = () => { students.forEach((s) => mark.set(s.id, 'present')); draw(); };
        panel.querySelector('#save').onclick = (ev) => busy(ev.currentTarget, async () => {
          await api('POST', `/api/classes/${id}/attendance`, { day, marks: [...mark].map(([userId, status]) => ({ userId, status })) });
          toast(t('act.saved'));
        });
      };
      draw();
    },
  };
  let rosterP = null;
  function roster() {
    const id = store.get('class', '');
    if (!id) return Promise.resolve([]);
    return (rosterP ??= api('GET', `/api/classes/${id}`).then((r) => r.students || []).catch(() => []));
  }
  let open = '';
  function toggle(p) {
    open = open === p ? '' : p;
    drawing = open === 'draw';
    canvas.classList.toggle('on', drawing);
    main.querySelectorAll('[data-p]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.p === open)));
    panel.hidden = !open;
    if (open) panels[open]();
  }

  function act(a) {
    if (a === 'quiz') return openQuiz();
    // During a quiz question, Next (keyboard, clicker, phone) first shows the answer, then moves on.
    if (quizOn() && a === 'next') return quizAct(quiz.revealed ? 'next' : 'reveal');
    if (quiz && a === 'escape') return quizAct('close');
    if (a === 'blank') { blank.hidden = !blank.hidden; report(); return; }
    if (a === 'hc') {
      const on = !store.get('hc', false);
      store.set('hc', on);
      document.documentElement.classList.toggle('sb-hc', on);
      main.querySelector('[data-a="hc"]').setAttribute('aria-pressed', String(on));
      return;
    }
    if (!blank.hidden) { blank.hidden = true; report(); return; }
    if (a === 'full') return document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {});
    if (a === 'exit') { if (document.fullscreenElement) document.exitFullscreen(); return go(`#/lesson/${encodeURIComponent(unitId)}`); }
    if (a === 'escape') return open ? toggle(open) : undefined;
    if (a === 'bigger' || a === 'smaller') {
      const k = Math.max(0.8, Math.min(2.2, store.get('scale', 1) + (a === 'bigger' ? 0.15 : -0.15)));
      store.set('scale', Math.round(k * 100) / 100);
      document.documentElement.style.setProperty('--sb-scale', k);
      return;
    }
    if (a === 'wb') return toggleWb();
    if (wb) {
      const p = move(wb.page, wb.pages, a);
      if (p !== wb.page) { wb.page = p; show(); }
      return;
    }
    const to = move(at, screens.length, a);
    if (to !== at) { at = to; show(); }
  }
  main.querySelectorAll('.sb-bar [data-a]').forEach((b) => (b.onclick = () => act(b.dataset.a)));
  main.querySelectorAll('[data-p]').forEach((b) => (b.onclick = () => toggle(b.dataset.p)));
  blank.onclick = () => { blank.hidden = true; report(); };
  $('#lg').onchange = (e) => {
    tl = e.target.value; store.set('lang', tl);
    screens = boardScreens(d, tl, labs, hasVideo); [...ink.keys()].filter((k) => typeof k === 'number').forEach((k) => ink.delete(k));
    at = Math.min(at, screens.length - 1); show();
  };
  // One room per board session serves the phone remote and the class quiz.
  async function ensureRoom(el) {
    if (!sessionStorage.getItem('sb.room')) {
      try {
        sessionStorage.setItem('sb.room', (await api('POST', '/api/rooms')).code);
      } catch (e) {
        el.innerHTML = html`<p>${e.message || t('sb.remoteFail')}</p>`;
        return null;
      }
      connect();
    }
    return sessionStorage.getItem('sb.room');
  }
  async function qrSvg(url) {
    const qr = (await import('../vendor/qrcode.js')).default(0, 'M');
    qr.addData(url);
    qr.make();
    return qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
  }

  // Class quiz: the lesson's one-tap checks as a live vote. Pupils join on their own devices with the room code;
  // the board shows how many chose each option, then the answer. Results stay on the board (no names ranked).
  const qbox = $('#quiz');
  let quiz = null; // { qs, i (-1 lobby, qs.length results), answers: Map, revealed, people: Map, scores: [] }
  const quizOn = () => !!quiz && quiz.i >= 0 && quiz.i < quiz.qs.length;
  const qo = { pics, get lang() { return tl; }, t };
  function toPupils(m) { room?.send(m); }
  function sendQuestion() {
    const q = quiz.qs[quiz.i];
    toPupils({ t: 'q', i: quiz.i, n: quiz.qs.length, q: q.q, pic: q.pic, count: q.count || 0, opts: q.opts });
  }
  async function drawQuiz() {
    if (!quiz) return;
    const code = sessionStorage.getItem('sb.room') || '';
    const done = quiz.i >= quiz.qs.length;
    if (quiz.i < 0) {
      qbox.innerHTML = html`<div class="sb-remote"><div class="sb-qr">${raw(await qrSvg(`${location.origin}/#/join/${code}`))}</div>
        <div><h2>${t('sb.quiz')}</h2><p>${t('sb.quizHow')}</p><p class="sb-code">${code.slice(0, 3)} ${code.slice(3)}</p>
        <p class="small soft">${location.host}/#/join</p>
        <p><b>${t('sb.joined', { n: quiz.people.size })}</b></p>
        <div class="row sb-people">${[...quiz.people.values()].map((n) => raw(html`<span class="chip">${n}</span>`))}</div></div></div>
        <div class="row">${quiz.qs.length ? raw(html`<button type="button" class="btn" data-q="start">${t('sb.quizStart', { n: quiz.qs.length })}</button>`)
          : raw(html`<p>${t('sb.quizNone')}</p>`)}
        <button type="button" class="btn ghost" data-q="close">${t('sb.exit')}</button></div>`;
    } else if (done) {
      const pct = (k) => (quiz.scores[k]?.total ? Math.round((100 * quiz.scores[k].right) / quiz.scores[k].total) : 0);
      qbox.innerHTML = html`<h2>${icon.star}${t('sb.quizDone')}</h2><ol class="sb-results">${quiz.qs.map((q, k) => raw(html`<li><span>${q.q}</span>
        <span class="sb-bar-o"><span style="width:${pct(k)}%"></span></span><b>${quiz.scores[k]?.total ? `${pct(k)}%` : '–'}</b></li>`))}</ol>
        <div class="row"><button type="button" class="btn ghost" data-q="again">${t('sb.again')}</button>
        <button type="button" class="btn" data-q="close">${t('sb.exit')}</button></div>`;
    } else {
      const q = quiz.qs[quiz.i];
      const r = tally(quiz.answers, q.opts, q.a);
      qbox.innerHTML = html`<p class="small soft">${t('activity.progress', { n: quiz.i + 1, m: quiz.qs.length })}</p>
        ${raw(questionHtml(q, qo))}
        <div class="sb-opts">${q.opts.map(([v, s], k) => raw(html`<div class="sb-opt c${k} ${quiz.revealed ? (v === q.a ? 'ok' : 'dim') : ''}">
          <span class="sb-fill" style="width:${r.total ? Math.round((100 * r.counts.get(v)) / r.total) : 0}%"></span>
          <span class="sb-opt-l">${raw(label(s, qo))}</span><b>${r.counts.get(v)}</b></div>`))}</div>
        <div class="row"><span>${t('sb.answered', { n: r.total, m: quiz.people.size })}</span><span class="sb-gap"></span>
        ${quiz.revealed ? raw(html`<b>${t('sb.rightN', { n: r.right, m: r.total })}</b>
          <button type="button" class="btn" data-q="next">${quiz.i + 1 < quiz.qs.length ? t('lesson.nextStep') : t('sb.results')}</button>`)
          : raw(html`<button type="button" class="btn" data-q="reveal">${t('sb.answer')}</button>`)}
        <button type="button" class="btn ghost" data-q="close">${t('sb.exit')}</button></div>`;
    }
    qbox.querySelectorAll('[data-q]').forEach((b) => (b.onclick = () => quizAct(b.dataset.q)));
  }
  function quizAct(a) {
    if (a === 'close') { quiz = null; qbox.hidden = true; return; }
    if (a === 'start' || a === 'again') {
      Object.assign(quiz, { i: 0, answers: new Map(), revealed: false, scores: [] });
      sendQuestion();
    } else if (a === 'reveal' && !quiz.revealed && quiz.i >= 0 && quiz.i < quiz.qs.length) {
      const q = quiz.qs[quiz.i];
      quiz.revealed = true;
      quiz.scores[quiz.i] = tally(quiz.answers, q.opts, q.a);
      toPupils({ t: 'reveal', i: quiz.i, a: q.a });
    } else if (a === 'next' && quiz.revealed) {
      Object.assign(quiz, { i: quiz.i + 1, answers: new Map(), revealed: false });
      if (quiz.i < quiz.qs.length) sendQuestion();
      else toPupils({ t: 'end' });
    } else return;
    drawQuiz();
  }
  async function openQuiz() {
    if (quiz) return quizAct('close');
    qbox.hidden = false;
    const code = await ensureRoom(qbox);
    if (!code) return;
    quiz = { qs: quizQuestions(screens), i: -1, answers: new Map(), revealed: false, people: new Map(), scores: [] };
    toPupils({ t: 'lobby', title: d.unit.title });
    drawQuiz();
  }

  // Phone remote: commands from the teacher's phone arrive here; the board reports where it is after each change.
  let room = null, linkState = 'off';
  function report(extra = {}) {
    room?.send({ t: 'state', at, n: screens.length, title: d.unit.title, kind: screens[at].type, blank: !blank.hidden,
      answer: !!stage.querySelector('.act-reveal'), ...extra });
  }
  function command(m) {
    if (!document.contains(stage)) return;
    if (m.t === 'joined') {
      if (quiz) { quiz.people.set(m.uid, m.name); if (quiz.i < 0 || !quiz.revealed) drawQuiz(); }
      return;
    }
    if (m.t === 'ans') {
      if (quiz && m.i === quiz.i && !quiz.revealed && quiz.qs[quiz.i]) {
        quiz.people.set(m.uid, m.name);
        quiz.answers.set(m.uid, Number(m.v));
        drawQuiz();
      }
      return;
    }
    if (['next', 'prev', 'first', 'last', 'blank'].includes(m.t)) act(m.t);
    else if (m.t === 'answer') return quizOn() ? quizAct('reveal') : stage.querySelector('.act-reveal')?.click();
    else if (m.t === 'pick') {
      if (open !== 'names') toggle('names');
      setTimeout(() => panel.querySelector('#go')?.click(), 300);
      return;
    } else if (m.t === 'timer') {
      if (open !== 'timer') toggle('timer');
      panel.querySelector(`[data-m="${Number(m.min)}"]`)?.click();
    }
    report();
  }
  function connect() {
    const code = sessionStorage.getItem('sb.room');
    if (!code || room) return;
    room = joinRoom(code, 'board', command, (s) => {
      if (s === 'gone') { sessionStorage.removeItem('sb.room'); room?.close(); room = null; s = 'off'; }
      linkState = s;
      const el = panel.querySelector('#link');
      if (el) el.textContent = t(`sb.link.${s}`);
      if (s === 'live' || s === 'poll') report();
    });
    offs.push(() => { room?.close(); room = null; });
  }
  connect();
  onKey = (e) => {
    if (!document.contains(stage)) return document.removeEventListener('keydown', onKey);
    const tag = e.target.tagName;
    if (/INPUT|TEXTAREA|SELECT/.test(tag) || (e.key === ' ' && /BUTTON|A|VIDEO/.test(tag))) return;
    const a = keyAction(e.key);
    if (!a) return;
    e.preventDefault();
    act(a);
  };
  document.addEventListener('keydown', onKey);
  // Swipe left or right on the lesson (not while drawing) moves between screens.
  let sx = null;
  stage.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') sx = e.clientX; });
  stage.addEventListener('pointerup', (e) => {
    if (sx === null) return;
    const dx = e.clientX - sx; sx = null;
    if (Math.abs(dx) > 120 && !e.target.closest('.act-box, .lab, video, iframe, input')) act(dx < 0 ? 'next' : 'prev');
  });
  // Keep the board awake during a long explanation; the lock drops when the tab hides, so take it again.
  const wake = () => document.visibilityState === 'visible' && navigator.wakeLock?.request('screen').then((l) => (lock = l)).catch(() => {});
  wake();
  const listen = (target, ev, f) => { target.addEventListener(ev, f); offs.push(() => target.removeEventListener(ev, f)); };
  listen(document, 'visibilitychange', wake);
  // Hide a resting mouse pointer so it does not sit on the projected lesson.
  let idle = 0;
  const rest = () => { main.classList.remove('sb-idle'); clearTimeout(idle); idle = setTimeout(() => main.classList.add('sb-idle'), 3000); };
  listen(document, 'pointermove', rest);
  offs.push(() => { clearTimeout(idle); main.classList.remove('sb-idle'); });
  listen(window, 'offline', () => toast(t('sb.offline')));
  listen(window, 'online', () => toast(t('sb.online')));
  rest();
  fit();
  show();
  void state;
}
