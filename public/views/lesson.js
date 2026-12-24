// One unit's lessons: a short intro first ("Start here"), then the full lesson step by step (one section per
// screen, quick checks between, the on-screen activity at the end), then "Do it": a practical with real things.
// "Lab": a pack of hands-on tasks made for this unit (label, trace, build, record, spot). Children see drafts of the
// practical, activity and lab (Owner, 13 Dec 2026); the intro and full lesson show once approved.
// Each in Sinhala, English or Tamil, with an optional YouTube video. Teachers write drafts; reviewers approve them.
import { api } from '../api.js';
import { t, lang } from '../i18n.js';
import { html, raw, busy, toast, icon } from '../ui.js';
import { parseTasks, parseLab, splitSteps, lessonScreens } from '../activities/logic.js';
import { renderTasks, loadPics } from '../activities/index.js';
import { labsForUnit, labName } from '../labs/index.js';

const TABS = ['intro', 'full', 'practical', 'lab'];

export default async function lesson(ctx) {
  const { main, args, state } = ctx;
  const u = state.me.user;
  const unitId = args[0] || '';
  const d = await api('GET', `/api/units/${encodeURIComponent(unitId)}/lessons`);
  const child = u.secret_kind === 'pin';
  const tl = child ? d.unit.lang : sessionStorage.getItem('lessonLang') || d.unit.lang || u.lang || lang;
  const kind = TABS.includes(args[1]) ? args[1] : 'intro';
  const one = (k) => d.lessons.find((x) => x.kind === k && x.lang === tl);
  const has = (k) => !!(one(k)?.body || one(k)?.video);
  const cur = one(kind);
  const tasks = parseTasks(one('activity')?.body);
  const back = `#/curriculum/${d.unit.grade}`;
  const link = (k) => `#/lesson/${encodeURIComponent(unitId)}/${k}`;
  const tabIcon = { intro: icon.star, full: icon.book, practical: icon.leaf, lab: icon.globe };
  const tabs = TABS.filter((k) => !['practical', 'lab'].includes(k) || has(k) || d.canWrite);
  const labs = labsForUnit(unitId);
  const writer = d.canWrite && !state.me.viewAs;

  main.innerHTML = html`<a class="small" href="${back}">${icon.left}${t('lesson.back')}</a>
    <h1 style="margin:6px 0 4px">${d.unit.ord}. ${d.unit.title}</h1>
    ${d.unit.titleEn && tl !== 'en' ? raw(html`<p class="soft" style="margin:0 0 10px">${d.unit.titleEn}</p>`) : ''}
    <div class="row" style="margin:10px 0 14px">
      <div class="seg" role="tablist">${tabs.map((k) => raw(html`<a role="tab" class="btn small ${k === kind ? '' : 'ghost'}" aria-selected="${k === kind}"
        href="${link(k)}">${tabIcon[k]}${t(`lesson.${k}`)}</a>`))}</div>
      ${child ? '' : raw(html`<select id="ll" style="width:auto" aria-label="${t('lib.lang')}">${['si', 'en', 'ta'].map((l) =>
        raw(html`<option value="${l}" ${raw(l === tl ? 'selected' : '')}>${t(`lang.${l}`)}</option>`))}</select>`)}</div>
    ${kind === 'intro' && d.video ? raw(unitVideo(d.video)) : ''}
    <section class="card lesson">${raw(view(cur, kind))}</section>
    ${!child && (ctx.isTeacher() || ctx.isAdmin()) ? raw(html`<p style="margin:0 0 10px"><a class="btn small ghost" href="#/smartboard/${encodeURIComponent(unitId)}">${icon.star}${t('sb.open')}</a>
      <a class="btn small ghost" href="#/sheet/${encodeURIComponent(unitId)}">${icon.print}${t('sheet.open')}</a></p>`) : ''}
    ${labs.length ? raw(html`<div class="row" style="margin-top:12px;flex-wrap:wrap"><b class="small">${t('lesson.labs')}</b>
      ${raw(labs.map((l) => html`<a class="btn small accent" href="#/lab/${l.id}">${t('lab.try', { name: labName(t, l) })}</a>`).join(''))}</div>`) : ''}
    ${d.unit.docId ? raw(html`<p style="margin-top:12px"><a class="btn small ghost" href="#/doc/${d.unit.docId}/${d.unit.fromPage}">${icon.book}${t('lesson.textbook')}</a></p>`) : ''}
    ${kind === 'intro' && (has('full') || tasks.length) ? raw(html`<p style="margin-top:14px"><a class="btn" href="${link('full')}">${t('lesson.next')}${icon.right}</a></p>`) : ''}
    ${kind === 'practical' && has('lab') ? raw(html`<p style="margin-top:14px"><a class="btn accent" href="${link('lab')}">${t('lesson.tryLab')}${icon.right}</a></p>`) : ''}
    ${writer ? raw(editor(cur, kind)) : ''}
    ${writer && kind === 'full' ? raw(editor(one('activity'), 'activity')) : ''}`;

  main.querySelector('#ll')?.addEventListener('change', (ev) => { sessionStorage.setItem('lessonLang', ev.target.value); ctx.render(); });
  main.querySelectorAll('form.lf').forEach((f) => {
    f.onsubmit = (ev) => {
      ev.preventDefault();
      const body = { kind: f.dataset.kind, lang: tl, video: f.lv?.value || '', body: f.lb.value, review: f.lr ? f.lr.value : undefined };
      busy(ev.submitter, async () => {
        const r = await api('POST', `/api/units/${encodeURIComponent(unitId)}/lessons`, body);
        toast(r.review === 'approved' ? t('lesson.savedLive') : t('lesson.savedDraft'));
        ctx.render();
      }, f.querySelector('.err'));
    };
  });
  main.querySelectorAll('[data-vreview]').forEach((b) => {
    b.onclick = () => busy(b, async () => {
      const r = await api('POST', `/api/units/${encodeURIComponent(unitId)}/video`, { review: b.dataset.vreview });
      toast(t(r.review === 'approved' ? 'lesson.videoApproved' : 'lesson.videoHidden'));
      ctx.render();
    });
  });
  if (kind === 'full') stepper();
  if (kind === 'practical') didIt();
  if (kind === 'lab') labPack();

  function paragraphs(body, lines = false) {
    return (body || '').replace(/\n+(?=# )/g, '\n\n').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean).map((p) => para(p, lines)).join('');
  }
  // `lines`: a block of several lines is a numbered list (practical steps, one per line).
  function para(p, lines = false) {
    const block = (x) => {
      const l = x.split('\n').map((y) => y.trim()).filter(Boolean);
      return lines && l.length > 1 ? html`<ol>${raw(l.map((y) => html`<li>${y}</li>`).join(''))}</ol>` : html`<p>${x}</p>`;
    };
    // A heading line may run straight into its paragraph ("# Title\ntext").
    const m = p.match(/^#\s+(.*)(?:\n([\s\S]*))?$/);
    return m ? html`<h2>${m[1]}</h2>${m[2] ? raw(block(m[2].trim())) : ''}` : block(p);
  }
  function chips(x) {
    const draft = x.review !== 'approved' ? html`<span class="chip warn">${t('review.draft')}</span> ` : '';
    const ai = x.source === 'ai' && !child ? html`<span class="chip">${t('lesson.ai')}</span>` : '';
    return draft || ai ? html`<div class="row" style="margin-bottom:8px">${raw(draft)}${raw(ai)}</div>` : '';
  }
  // The unit's narrated video on R2: voiced in the unit's language, subtitles in all three (the viewer's on by default
  // when it differs). Reviewers approve it before pupils see it.
  function unitVideo(v) {
    const base = `https://files.eschool.edu.lk/videos/${encodeURIComponent(v.id)}`;
    const sub = child ? '' : u.lang;
    const tracks = ['si', 'en', 'ta'].map((l) => html`<track kind="subtitles" srclang="${l}" label="${t(`lang.${l}`)}" src="${base}/${l}.vtt"
      ${raw(l === sub && l !== v.lang ? 'default' : '')}>`).join('');
    const review = d.canApprove && !state.me.viewAs
      ? html`<div class="row" style="margin-top:8px">${raw(v.review === 'approved' ? '' : html`<span class="chip warn">${t('review.draft')}</span>`)}
        <button class="btn small ${v.review === 'approved' ? 'ghost' : ''}" data-vreview="${v.review === 'approved' ? 'draft' : 'approved'}">
        ${t(v.review === 'approved' ? 'lesson.videoHide' : 'lesson.videoApprove')}</button></div>` : '';
    return html`<section class="card lesson"><h2 style="margin-top:0">${t('lesson.videoTitle')}</h2>
      <video controls preload="metadata" crossorigin="anonymous" playsinline poster="${base}/thumb.jpg" style="width:100%;border-radius:12px">
      <source src="${base}/video.mp4" type="video/mp4">${raw(tracks)}</video>${raw(review)}</section>`;
  }
  function video(x, k) {
    return x.video ? html`<div class="video"><iframe src="https://www.youtube-nocookie.com/embed/${x.video}?rel=0" title="${t(`lesson.${k}`)}"
      loading="lazy" allow="encrypted-media; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div>` : '';
  }
  function view(x, k) {
    if (k === 'full' && tasks.length && (!x || (!x.video && !x.body))) return '<div id="steps"></div>';
    if (!x || (!x.video && !x.body)) return html`<div class="empty">${t(child ? 'lesson.noneKid' : 'lesson.none')}</div>`;
    if (k === 'full') return `${chips(x)}${video(x, k)}<div id="steps"></div>`;
    if (k === 'lab') return `${chips(x)}<div class="lab-pack"></div>`;
    const did = k === 'practical' ? html`<div class="row did" style="margin-top:14px"></div>` : '';
    return `${chips(x)}${video(x, k)}<div class="lesson-text">${paragraphs(x.body, k === 'practical')}</div>${did}`;
  }

  // The full lesson, one section per screen. Quick checks: tasks with "after": n follow section n; when the activity
  // names none, one task follows every second section. The other tasks make the activity on the last screen.
  async function stepper() {
    const box = main.querySelector('#steps');
    if (!box) return;
    const screens = lessonScreens(splitSteps(cur?.body), tasks);
    const pics = await loadPics();
    let at = 0;
    const draw = () => {
      const s = screens[at];
      const last = at === screens.length - 1;
      box.innerHTML = html`<div class="steps-top"><span class="small soft">${t('lesson.step', { n: at + 1, m: screens.length })}</span>
        <span class="dots" aria-hidden="true">${raw(screens.map((_, k) => `<i class="${k === at ? 'on' : k < at ? 'seen' : ''}"></i>`).join(''))}</span></div>
        ${s.activity ? raw(html`<h2>${t('lesson.activity')}</h2>`) : raw(html`<div class="lesson-text">${raw(s.text.map(para).join(''))}</div>`)}
        <div class="act-box"></div>
        <div class="row steps-nav">
          ${at ? raw(html`<button type="button" class="btn ghost" data-go="-1">${icon.left}${t('lesson.prev')}</button>`) : ''}
          ${!last ? raw(html`<button type="button" class="btn" data-go="1">${t('lesson.nextStep')}${icon.right}</button>`)
            : has('practical') ? raw(html`<a class="btn accent" href="${link('practical')}">${t('lesson.doIt')}${icon.right}</a>`) : ''}</div>`;
      const qs = s.activity || s.checks;
      if (qs.length) {
        const a = box.querySelector('.act-box');
        if (!s.activity) a.insertAdjacentHTML('beforebegin', html`<p class="small soft act-label">${t('lesson.check')}</p>`);
        renderTasks(a, qs, { t, lang: tl, pics });
      }
      box.querySelectorAll('[data-go]').forEach((b) => { b.onclick = () => { at += Number(b.dataset.go); draw(); box.scrollIntoView({ block: 'start', behavior: 'smooth' }); }; });
    };
    if (screens.length) draw();
  }

  // The unit's lab pack: title, a short intro, then its tasks one by one (same engine as the activity).
  async function labPack() {
    const box = main.querySelector('.lab-pack');
    const p = box && parseLab(cur?.body);
    if (!p) { if (box) box.innerHTML = html`<div class="empty">${t(child ? 'lesson.noneKid' : 'lesson.none')}</div>`; return; }
    box.innerHTML = html`<h2>${p.title}</h2>${p.intro ? raw(html`<p>${p.intro}</p>`) : ''}<div class="act-box"></div>`;
    renderTasks(box.querySelector('.act-box'), p.tasks, { t, lang: tl, pics: await loadPics() });
  }

  // "We did it!": remembered on this device for this child and unit, nothing sent to the server.
  function didIt() {
    const row = main.querySelector('.did');
    if (!row) return;
    const key = `did:${u.id}:${unitId}`;
    const show = () => {
      const done = localStorage.getItem(key);
      row.innerHTML = done ? html`<span class="chip ok">${icon.star}${t('lesson.didDone')}</span>`
        : html`<button type="button" class="btn accent">${icon.star}${t('lesson.did')}</button>`;
      const b = row.querySelector('button');
      if (b) b.onclick = () => { localStorage.setItem(key, String(Date.now())); toast(t('activity.right')); show(); };
    };
    show();
  }

  function editor(x, k) {
    const json = k === 'activity' || k === 'lab';
    return html`<details class="card" style="margin-top:16px" ${raw(x || json ? '' : 'open')}><summary><b>${t('lesson.edit', { kind: t(`lesson.${k}`), lang: t(`lang.${tl}`) })}</b></summary>
      <form class="lf" data-kind="${k}" style="margin-top:10px">
        ${json ? '' : raw(html`<div class="field"><label for="lv-${k}">${t('lesson.video')}</label><input id="lv-${k}" name="lv" inputmode="url" placeholder="https://youtu.be/..." value="${x?.video ? `https://youtu.be/${x.video}` : ''}">
          <p class="small soft">${t('lesson.videoHint')}</p></div>`)}
        <div class="field"><label for="lb-${k}">${t(json ? 'lesson.json' : 'lesson.text')}</label><textarea id="lb-${k}" name="lb" rows="10" maxlength="20000" ${raw(json ? 'spellcheck="false" style="font-family:monospace"' : '')}>${x?.body || ''}</textarea>
          <p class="small soft">${t(json ? (k === 'lab' ? 'lesson.labHint' : 'lesson.jsonHint') : k === 'practical' ? 'lesson.practicalHint' : 'lesson.textHint')}</p></div>
        ${d.canApprove ? raw(html`<div class="field"><label for="lr-${k}">${t('cur.review')}</label><select id="lr-${k}" name="lr">${['draft', 'approved'].map((r) =>
          raw(html`<option value="${r}" ${raw(r === (x?.review || 'draft') ? 'selected' : '')}>${t(`review.${r}`)}</option>`))}</select></div>`)
          : raw(html`<p class="small soft">${t('lesson.reviewNote')}</p>`)}
        <p class="err" role="alert"></p><button class="btn">${t('act.save')}</button></form></details>`;
  }
}
