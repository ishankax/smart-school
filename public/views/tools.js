// Teacher tools (#/tools): class name picker, countdown timer, dice, work signal light and quick random groups.
// All run in the browser; nothing is saved. A full-screen button suits a classroom projector.
import { t, lang } from '../i18n.js';
import { html, raw, icon, speak } from '../ui.js';
import { api } from '../api.js';

const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
let timer = null;

// A short beep with the Web Audio API (no sound files to load).
export function beep(times = 3) {
  try {
    const ac = new AudioContext();
    for (let i = 0; i < times; i++) {
      const o = ac.createOscillator(), g = ac.createGain();
      o.frequency.value = 880; o.connect(g); g.connect(ac.destination);
      g.gain.setValueAtTime(0.25, ac.currentTime + i * 0.4); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + i * 0.4 + 0.3);
      o.start(ac.currentTime + i * 0.4); o.stop(ac.currentTime + i * 0.4 + 0.3);
    }
  } catch { /* no audio: the screen still shows time is up */ }
}

// Countdown ring shared with the student helpers. Returns nothing; draws into el.
export function countdown(el, presets) {
  clearInterval(timer);
  let left = 0, total = 0;
  const draw = () => {
    const m = Math.floor(left / 60), s = String(left % 60).padStart(2, '0');
    el.innerHTML = html`<div class="ring ${left === 0 && total ? 'done' : ''}" style="--p:${total ? left / total : 0}"><span>${m}:${s}</span></div>
      <div class="row" style="justify-content:center">${presets.map((p) => raw(html`<button type="button" class="btn small ghost" data-m="${p}">${t('tools.min', { n: p })}</button>`))}
        <button type="button" class="btn small" data-stop>${t('tools.stop')}</button></div>`;
    el.querySelectorAll('[data-m]').forEach((b) => (b.onclick = () => start(Number(b.dataset.m) * 60)));
    el.querySelector('[data-stop]').onclick = () => { clearInterval(timer); left = 0; total = 0; draw(); };
  };
  const start = (secs) => {
    clearInterval(timer); left = total = secs; draw();
    timer = setInterval(() => {
      if (!el.isConnected) return clearInterval(timer);
      left--; draw();
      if (left <= 0) { clearInterval(timer); beep(); }
    }, 1000);
  };
  draw();
}

export default async function toolsView({ main }) {
  const { classes } = await api('GET', '/api/classes').catch(() => ({ classes: [] }));
  main.innerHTML = html`<h1>${t('tools.title')}</h1><p class="soft">${t('tools.lead')}</p>
    <div class="tool-grid">
      <section class="card tool" id="picker"><h2>${icon.people}${t('tools.picker')}</h2>
        <select id="pcls" aria-label="${t('tools.class')}">${classes.length ? classes.map((c) => raw(html`<option value="${c.id}">${c.name}</option>`))
          : raw(html`<option value="">${t('tools.noClass')}</option>`)}</select>
        <div class="big-name" id="pname" aria-live="polite">?</div>
        <div class="row"><button type="button" class="btn" id="pgo">${icon.right}${t('tools.pick')}</button><span class="small soft" id="pleft"></span></div></section>
      <section class="card tool"><h2>${icon.ok}${t('tools.timer')}</h2><div id="timer"></div></section>
      <section class="card tool"><h2>${icon.num}${t('tools.dice')}</h2>
        <div class="dice" id="dice"><span>1</span><span>1</span></div>
        <div class="row"><button type="button" class="btn" id="roll">${t('tools.roll')}</button>
          <label class="row small" style="margin:0"><input type="checkbox" id="two" checked style="width:auto;min-height:0">${t('tools.twoDice')}</label></div></section>
      <section class="card tool"><h2>${icon.shield}${t('tools.light')}</h2>
        <div class="light" id="light" data-c="green"><i class="red"></i><i class="amber"></i><i class="green"></i></div>
        <p class="small soft" id="lightText">${t('tools.light.green')}</p>
        <button type="button" class="btn ghost" id="lightGo">${t('tools.next')}</button></section>
      <section class="card tool"><h2>${icon.people}${t('tools.groups')}</h2>
        <div class="row"><select id="gcls" style="flex:1" aria-label="${t('tools.class')}">${classes.map((c) => raw(html`<option value="${c.id}">${c.name}</option>`))}</select>
          <input id="gsize" type="number" min="2" max="10" value="4" style="width:80px" aria-label="${t('tools.groupSize')}"></div>
        <button type="button" class="btn" id="ggo" style="margin-top:8px">${t('tools.makeGroups')}</button><div id="gout"></div></section>
    </div>
    <button type="button" class="btn ghost" id="full">${icon.swap}${t('tools.fullscreen')}</button>`;

  // Name picker: every pupil once before anyone repeats; the names roll before landing.
  const roster = {};
  const names = async (id) => (roster[id] ??= id ? (await api('GET', `/api/classes/${id}`)).students.map((s) => s.name) : []);
  let bag = [];
  main.querySelector('#pcls').onchange = () => { bag = []; main.querySelector('#pleft').textContent = ''; };
  main.querySelector('#pgo').onclick = async () => {
    const all = await names(main.querySelector('#pcls').value);
    if (!all.length) return;
    if (!bag.length) bag = shuffle(all);
    const chosen = bag.pop(), out = main.querySelector('#pname');
    let i = 0;
    const roll = setInterval(() => { out.textContent = all[i++ % all.length]; }, 70);
    setTimeout(() => { clearInterval(roll); out.textContent = chosen; out.classList.remove('pop'); void out.offsetWidth; out.classList.add('pop');
      speak(chosen, lang); main.querySelector('#pleft').textContent = t('tools.left', { n: bag.length }); }, 1200);
  };
  countdown(main.querySelector('#timer'), [1, 2, 5, 10]);
  main.querySelector('#roll').onclick = () => {
    const d = main.querySelector('#dice'); d.classList.remove('rolling'); void d.offsetWidth; d.classList.add('rolling');
    const two = main.querySelector('#two').checked;
    setTimeout(() => { d.innerHTML = Array.from({ length: two ? 2 : 1 }, () => `<span>${1 + Math.floor(Math.random() * 6)}</span>`).join(''); }, 350);
  };
  const ORDER = ['green', 'amber', 'red'];
  main.querySelector('#lightGo').onclick = () => {
    const l = main.querySelector('#light'), c = ORDER[(ORDER.indexOf(l.dataset.c) + 1) % 3];
    l.dataset.c = c; main.querySelector('#lightText').textContent = t(`tools.light.${c}`);
  };
  main.querySelector('#ggo').onclick = async () => {
    const all = shuffle(await names(main.querySelector('#gcls').value));
    const size = Math.max(2, Number(main.querySelector('#gsize').value) || 4), count = Math.max(1, Math.round(all.length / size));
    const groups = Array.from({ length: count }, () => []);
    all.forEach((n, i) => groups[i % count].push(n));
    main.querySelector('#gout').innerHTML = all.length ? html`<div class="grid" style="margin-top:8px">${groups.map((g, i) => raw(html`
      <div class="card" style="margin:0;background:var(--t${(i % 6) + 1})"><b>${t('tools.group', { n: i + 1 })}</b><div class="small">${g.join(', ')}</div></div>`))}</div>` : '';
  };
  main.querySelector('#full').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.());
}
