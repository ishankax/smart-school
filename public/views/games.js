// Games (#/games): quick maths for the pupil's grade, picture words, and picture memory. Each finished round is
// saved to the weekly scoreboard (#/scores). Pictures are the openly licensed sets in /explore/pictures.json.
import { t, lang } from '../i18n.js';
import { html, raw, icon, art, speak, PICS } from '../ui.js';
import { api } from '../api.js';
import { sfx, celebrate, levelUp } from '../fun.js';
import { mathsQuestion, choices } from '../explore/maths.js';
import { letters, spellTiles, traceScore, traced } from '../explore/spell.js';

const ROUND = 10;
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const rnd = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1));
let pics;
const loadPics = async () => (pics ??= (await fetch('/explore/pictures.json').then((r) => r.json())).flatMap((s) => s.items));
const word = (x) => x[lang] || x.en;

export default async function gamesView(ctx) {
  const { main, args, state } = ctx;
  const on = state.settings['games.enabled'];
  // A game the school switched off opens the hub instead.
  const game = !Array.isArray(on) || on.includes(args[0]) ? args[0] : undefined;
  if (game === 'maths' || game === 'words') return quiz(ctx, game);
  if (game === 'memory') return memory(ctx);
  if (game === 'spell') return spell(ctx);
  if (game === 'trace') return trace(ctx);
  const grade = state.me.user.grade;
  main.innerHTML = html`<h1>${t('games.title')}</h1><p class="soft">${t('games.lead')}</p>
    <div class="tiles">
      <a class="tile" data-g="maths" href="#/games/maths">${art('school/abacus')}<span class="ico">${icon.num}</span><b>${t('games.maths')}</b>
        <span class="small">${grade ? t('grade.n', { n: grade }) : t('games.mathsHint')}</span></a>
      <a class="tile" data-g="words" href="#/games/words">${art('school/alphabet')}<span class="ico">${icon.book}</span><b>${t('games.words')}</b><span class="small">${t('games.wordsHint')}</span></a>
      <a class="tile" data-g="spell" href="#/games/spell">${art('school/notebook')}<span class="ico">${icon.book}</span><b>${t('games.spell')}</b><span class="small">${t('games.spellHint')}</span></a>
      <a class="tile" data-g="trace" href="#/games/trace">${art('school/pencil')}<span class="ico">${icon.star}</span><b>${t('games.trace')}</b><span class="small">${t('games.traceHint')}</span></a>
      <a class="tile" data-g="memory" href="#/games/memory">${art('school/jigsaw')}<span class="ico">${icon.star}</span><b>${t('games.memory')}</b><span class="small">${t('games.memoryHint')}</span></a>
      <a class="tile" href="#/pictures/animals">${art('school/camera')}<span class="ico">${icon.search}</span><b>${t('pics.quiz')}</b><span class="small">${t('pics.tileHint')}</span></a>
      <a class="tile" href="#/maps">${art('school/world-map')}<span class="ico">${icon.globe}</span><b>${t('maps.title')}</b><span class="small">${t('maps.tileHint')}</span></a>
      <a class="tile" href="#/scores">${art('school/trophy')}<span class="ico">${icon.ok}</span><b>${t('scores.title')}</b><span class="small">${t('scores.hint')}</span></a>
    </div>`;
  if (Array.isArray(on)) main.querySelectorAll('[data-g]').forEach((a) => { if (!on.includes(a.dataset.g)) a.remove(); });
}

// A ten-question round with four choices: maths sums or picture words.
async function quiz(ctx, game) {
  const { main, state } = ctx;
  const items = game === 'words' ? await loadPics() : null;
  let grade = state.me.user.grade || 3;
  let n = 0, right = 0;
  const next = () => {
    if (n === ROUND) return finish(ctx, game, right, ROUND);
    let q, opts, ans, prompt;
    if (game === 'maths') {
      q = mathsQuestion(grade); ans = q.a; opts = choices(q.a);
      prompt = html`<div class="game-q">${q.q} = ?</div>`;
    } else {
      const x = pick(items); ans = word(x);
      opts = shuffle([x, ...shuffle(items.filter((y) => word(y) !== ans)).slice(0, 3)]).map(word);
      prompt = html`<img class="game-pic" src="${PICS}${x.img.slice(5)}" alt="" width="${x.w}" height="${x.h}">`;
    }
    main.innerHTML = html`<div class="sec"><h1 style="margin:0">${t(`games.${game}`)}</h1>
        ${game === 'maths' && !state.me.user.grade ? raw(html`<select id="grade" aria-label="${t('grade.label')}" style="width:auto">${[1, 2, 3, 4, 5].map((g) =>
          raw(html`<option value="${g}" ${g === grade ? 'selected' : ''}>${t('grade.n', { n: g })}</option>`))}</select>`) : ''}</div>
      <div class="dots game-dots" aria-label="${t('games.progress', { n: n + 1, of: ROUND })}">${Array.from({ length: ROUND }, (_, i) =>
        raw(html`<i class="${i < n ? 'on' : i === n ? 'now' : ''}"></i>`))}</div>
      <div class="card game-card">${raw(prompt)}
        <div class="game-opts">${opts.map((o) => raw(html`<button type="button" class="btn ghost" data-o="${o}">${o}</button>`))}</div></div>
      <p class="small soft" style="text-align:center">${t('games.score', { n: right })}</p>`;
    main.querySelector('#grade')?.addEventListener('change', (e) => { grade = Number(e.target.value); n = 0; right = 0; next(); });
    main.querySelectorAll('[data-o]').forEach((b) => (b.onclick = () => {
      const ok = b.dataset.o === String(ans);
      if (ok) right++;
      if (game === 'words') speak(String(ans), lang);
      b.classList.add(ok ? 'good' : 'bad'); sfx(ok ? 'good' : 'bad');
      if (!ok) main.querySelector(`[data-o="${CSS.escape(String(ans))}"]`)?.classList.add('good');
      main.querySelectorAll('[data-o]').forEach((x) => (x.disabled = true));
      n++;
      setTimeout(next, ok ? 600 : 1300);
    }));
  };
  next();
}

// Spell it: see the picture, hear the word, tap its letters in order. A word spelt with at most one slip scores.
async function spell(ctx) {
  const { main } = ctx;
  const items = (await loadPics()).filter((x) => { const l = letters(word(x)); if (/[\s-]/.test(word(x))) return false; return l.length >= 2 && l.length <= 7; });
  const words = shuffle(items).slice(0, ROUND);
  let n = 0, right = 0;
  const next = () => {
    if (n === words.length) return finish(ctx, 'spell', right, words.length);
    const x = words[n], w = word(x), want = letters(w);
    let got = 0, slips = 0;
    main.innerHTML = html`<div class="sec"><h1 style="margin:0">${t('games.spell')}</h1></div>
      <div class="dots game-dots" aria-label="${t('games.progress', { n: n + 1, of: words.length })}">${words.map((_, i) =>
        raw(html`<i class="${i < n ? 'on' : i === n ? 'now' : ''}"></i>`))}</div>
      <div class="card game-card"><img class="game-pic" src="${PICS}${x.img.slice(5)}" alt="" width="${x.w}" height="${x.h}">
        <button type="button" class="btn ghost" id="say">${icon.speak}${t('games.hear')}</button>
        <div class="spell-slots" aria-live="polite">${want.map(() => raw(html`<span class="slot"></span>`))}</div>
        <div class="spell-tiles">${spellTiles(w, items.map(word), 2).map((l) => raw(html`<button type="button" class="tile-l" data-l="${l}">${l}</button>`))}</div></div>
      <p class="small soft" style="text-align:center">${t('games.score', { n: right })}</p>`;
    const say = () => speak(w, lang);
    main.querySelector('#say').onclick = say;
    say();
    const slots = main.querySelectorAll('.slot');
    main.querySelectorAll('[data-l]').forEach((b) => (b.onclick = () => {
      if (b.dataset.l !== want[got]) { slips++; sfx('bad'); b.classList.remove('bad'); void b.offsetWidth; b.classList.add('bad'); return; }
      slots[got].textContent = b.dataset.l; slots[got].classList.add('good'); b.disabled = true; got++;
      if (got < want.length) return;
      const ok = slips <= 1;
      if (ok) right++;
      main.querySelector('.spell-slots').classList.add(ok ? 'good' : 'done'); if (ok) sfx('good');
      say(); n++;
      setTimeout(next, 1200);
    }));
  };
  next();
}

// Trace letters (Grades 1-2): a big faint letter; trace it with a finger. Checked by how much of the letter was
// covered and how much of the drawing stayed on it (explore/spell.js traceScore).
const ABC = {
  si: 'අආඇඈඉඊඋඌඑඒඔඕකගචජටඩතදනපබමයරලවසහළ',
  ta: ['அ', 'ஆ', 'இ', 'ஈ', 'உ', 'ஊ', 'எ', 'ஏ', 'ஐ', 'ஒ', 'ஓ', 'க', 'ங', 'ச', 'ஞ', 'ட', 'ண', 'த', 'ந', 'ப', 'ம', 'ய', 'ர', 'ல', 'வ', 'ழ', 'ள', 'ற', 'ன'],
  en: 'abcdefghijklmnopqrstuvwxyz',
};
async function trace(ctx) {
  const { main } = ctx;
  const set = [...(ABC[lang] || ABC.si)], todo = shuffle(set).slice(0, 5);
  const S = 300, FONT = `700 ${lang === 'en' ? 240 : 200}px ${getComputedStyle(document.body).fontFamily}`;
  let n = 0, right = 0;
  const pixels = (draw) => {
    const c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = FONT; draw(g);
    const d = g.getImageData(0, 0, S, S).data, out = new Uint8Array(S * S);
    for (let i = 0; i < out.length; i++) out[i] = d[i * 4 + 3] > 40 ? 1 : 0;
    return out;
  };
  const next = () => {
    if (n === todo.length) return finish(ctx, 'trace', right, todo.length);
    const ch = todo[n];
    main.innerHTML = html`<div class="sec"><h1 style="margin:0">${t('games.trace')}</h1></div>
      <div class="dots game-dots" aria-label="${t('games.progress', { n: n + 1, of: todo.length })}">${todo.map((_, i) =>
        raw(html`<i class="${i < n ? 'on' : i === n ? 'now' : ''}"></i>`))}</div>
      <div class="card game-card"><canvas id="pad" class="trace-pad" width="${S}" height="${S}" aria-label="${t('games.traceHint')}"></canvas>
        <p id="msg" class="small" aria-live="polite" style="min-height:1.4em;margin:6px 0"></p>
        <div class="row" style="justify-content:center"><button type="button" class="btn ghost" id="clear">${t('games.clear')}</button>
          <button type="button" class="btn" id="check">${icon.ok}${t('games.check')}</button>
          <button type="button" class="btn ghost" id="skip">${t('games.skip')}</button></div></div>`;
    const pad = main.querySelector('#pad'), g = pad.getContext('2d');
    const mask = pixels((c) => c.fillText(ch, S / 2, S / 2 + 10));
    const zone = pixels((c) => { c.lineWidth = 34; c.lineJoin = 'round'; c.strokeText(ch, S / 2, S / 2 + 10); c.fillText(ch, S / 2, S / 2 + 10); });
    const ink = document.createElement('canvas'); ink.width = ink.height = S; const k = ink.getContext('2d');
    for (const c of [g, k]) { c.lineWidth = 22; c.lineCap = c.lineJoin = 'round'; }
    const guide = () => {
      g.clearRect(0, 0, S, S); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = FONT;
      g.fillStyle = 'rgba(120,120,140,.22)'; g.fillText(ch, S / 2, S / 2 + 10);
      g.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--accent') || '#f97316';
      k.clearRect(0, 0, S, S);
    };
    guide(); speak(ch, lang);
    let last = null;
    const at = (e) => { const r = pad.getBoundingClientRect(); return [(e.clientX - r.left) * S / r.width, (e.clientY - r.top) * S / r.height]; };
    pad.onpointerdown = (e) => { pad.setPointerCapture(e.pointerId); last = at(e); };
    pad.onpointermove = (e) => {
      if (!last) return;
      const p = at(e);
      for (const c of [g, k]) { c.beginPath(); c.moveTo(...last); c.lineTo(...p); c.stroke(); }
      last = p;
    };
    pad.onpointerup = pad.onpointercancel = () => (last = null);
    main.querySelector('#clear').onclick = guide;
    main.querySelector('#skip').onclick = () => { n++; next(); };
    main.querySelector('#check').onclick = () => {
      const d = k.getImageData(0, 0, S, S).data, stroke = new Uint8Array(S * S);
      for (let i = 0; i < stroke.length; i++) stroke[i] = d[i * 4 + 3] > 40 ? 1 : 0;
      const msg = main.querySelector('#msg');
      if (traced(traceScore(mask, zone, stroke))) {
        right++; n++; msg.textContent = t('games.great'); speak(t('games.great'), lang); setTimeout(next, 900);
      } else {
        msg.textContent = t('games.traceAgain'); guide();
      }
    };
  };
  next();
}

// Picture memory: twelve cards, six pairs. Fewer turns, more points (12 for a perfect game).
async function memory(ctx) {
  const { main } = ctx;
  const items = shuffle(await loadPics()).slice(0, 6);
  const cards = shuffle([...items, ...items]).map((x, i) => ({ x, i, open: false, done: false }));
  let first = null, turns = 0, busy = false;
  const draw = () => {
    main.innerHTML = html`<div class="sec"><h1 style="margin:0">${t('games.memory')}</h1><span class="chip">${t('games.turns', { n: turns })}</span></div>
      <div class="memory">${cards.map((c) => raw(html`<button type="button" class="mcard ${c.open || c.done ? 'open' : ''} ${c.done ? 'done' : ''}" data-i="${c.i}"
        aria-label="${c.open || c.done ? word(c.x) : t('games.hidden')}"><span class="face back">${icon.star}</span>
        <span class="face front"><img src="${PICS}${c.x.img.slice(5)}" alt=""><small>${word(c.x)}</small></span></button>`))}</div>`;
    main.querySelectorAll('.mcard').forEach((b) => (b.onclick = () => flip(cards[Number(b.dataset.i)])));
  };
  const flip = (c) => {
    if (busy || c.open || c.done) return;
    c.open = true;
    if (!first) { first = c; return draw(); }
    turns++;
    if (first.x === c.x) { first.done = c.done = true; speak(word(c.x), lang); first = null; draw(); }
    else { busy = true; draw(); setTimeout(() => { first.open = c.open = false; first = null; busy = false; draw(); }, 900); }
    if (cards.every((k) => k.done)) setTimeout(() => finish(ctx, 'memory', Math.max(0, Math.min(12, 18 - turns)), 12), 700);
  };
  draw();
}

// End of a round: stars, a burst of confetti, and the score saved to the weekly board.
async function finish(ctx, game, points, total) {
  const { main } = ctx;
  const r = await api('POST', '/api/scores', { game, points, total }).catch(() => null);
  const stars = r?.stars ?? (points * 10 >= total * 9 ? 3 : points * 10 >= total * 6 ? 2 : points ? 1 : 0);
  main.innerHTML = html`<div class="card game-end">
      <div class="stars">${[1, 2, 3].map((i) => raw(html`<span class="${i <= stars ? 'lit' : ''}" style="animation-delay:${i * 0.15}s">${icon.star}</span>`))}</div>
      <h1>${t(stars === 3 ? 'games.great' : stars ? 'games.good' : 'games.again')}</h1>
      <p style="font-size:22px;font-weight:800;margin:6px 0">${points} / ${total}</p>
      ${r ? raw(html`<p class="soft">${t('scores.weekPoints', { n: r.week })} · <b>+${points * 10} XP</b></p>`) : ''}
      <div class="row" style="justify-content:center"><a class="btn" href="#/games/${game}" id="again">${icon.right}${t('games.playAgain')}</a>
        <a class="btn ghost" href="#/scores">${t('scores.title')}</a><a class="btn ghost" href="#/games">${t('games.all')}</a></div>
    </div>`;
  if (stars) speak(t(stars === 3 ? 'games.great' : 'games.good'), lang);
  if (stars) { sfx('win'); celebrate(stars * 20); }
  if (r?.total != null) levelUp(r.total, ctx.state.me.user.id);
  // Same hash as the current page would not re-render; force it.
  main.querySelector('#again').onclick = (e) => { e.preventDefault(); gamesView({ ...ctx, args: [game] }); };
}
