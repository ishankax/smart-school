// Hands-on task types of lab packs (lesson kind "lab"): label, trace, build, record, spot. Called by renderTasks
// with the same helpers as the six activity types. Tapping and finger drawing only; nothing leaves the device.
import { html, raw } from '../ui.js';
import { FIGURES } from './figures.js';
import { shuffle, matchRights, spotRight, buildJoin, traceScore, traceOk, calloutSpots } from './logic.js';

// Own stylesheet, so lab packs do not need edits to style.css.
if (typeof document !== 'undefined' && !document.querySelector('link[data-hands]')) {
  document.head.insertAdjacentHTML('beforeend', '<link rel="stylesheet" href="/activities/hands.css" data-hands>');
}

/** label: the figure with numbered dots; dot by dot, the child taps the name of that part. */
function label(h) {
  const { x, body } = h;
  const f = FIGURES[x.fig];
  const { texts, want } = matchRights(x.parts);
  const opts = shuffle(texts.map((s, k) => [k, s]));
  const fig = document.createElement('div');
  fig.className = 'hand-fig';
  body.before(fig);
  // Numbers sit in a column on the left or right of the drawing with a line to their part, so close parts
  // (eye, nose, mouth) never cover each other.
  const spots = calloutSpots(x.parts.map(([p]) => f.parts[p]));
  let k = 0;
  const draw = () => {
    fig.innerHTML = `<svg viewBox="-24 0 248 200" role="img" aria-label="${x.fig}">${f.svg}${x.parts.map(([p], i) => {
      const [ax, ay] = f.parts[p];
      const [cx, cy] = spots[i];
      const cls = i < k ? 'done' : i === k ? 'now' : '';
      return `<g class="hand-dot ${cls}"><path d="M${cx} ${cy}L${ax} ${ay}"/><circle class="tip" cx="${ax}" cy="${ay}" r="3"/>
        <circle cx="${cx}" cy="${cy}" r="10"/><text x="${cx}" y="${cy + 4}" text-anchor="middle">${i + 1}</text></g>`;
    }).join('')}</svg>
      <ol class="hand-names">${x.parts.map(([, name], i) => html`<li class="${i < k ? 'done' : ''}">${i < k ? name : '?'}</li>`).join('')}</ol>`;
  };
  const step = () => {
    draw();
    h.want(String(want[k]));
    h.buttons(opts, (v, b) => {
      if (Number(v) !== want[k]) return h.no(b);
      b.classList.add('ok');
      if (++k < x.parts.length) setTimeout(step, 350);
      else { draw(); h.ok(b); h.done(); }
    });
  };
  step();
}

/** trace: a big pale letter; the child draws over it with a finger, then taps Check. */
function trace(h) {
  const { x, body, t } = h;
  let g = 0;
  const N = 260;
  const step = () => {
    const ch = x.glyphs[g];
    body.innerHTML = html`<div class="hand-trace"><canvas width="${N}" height="${N}" aria-label="${ch}"></canvas></div>
      <div class="row"><button type="button" class="btn ghost small" data-c="clear">${t('hands.clear')}</button>
      <button type="button" class="btn small" data-c="check">${t('hands.check')}</button>
      ${x.glyphs.length > 1 ? raw(html`<span class="small soft">${g + 1} / ${x.glyphs.length}</span>`) : ''}</div>`;
    const cv = body.querySelector('canvas');
    const c = cv.getContext('2d');
    // Big letters; a long syllable (கால், දින්) shrinks until it fits 85% of the width.
    const face = '"Noto Sans Sinhala", "Noto Sans Tamil", Nunito, sans-serif';
    let size = Math.round(N * 0.62);
    c.font = `${size}px ${face}`;
    const w = c.measureText(ch).width;
    if (w > N * 0.85) size = Math.floor((size * N * 0.85) / w);
    const font = `${size}px ${face}`;
    const mask = (extra) => {
      const m = document.createElement('canvas');
      m.width = m.height = N;
      const mc = m.getContext('2d');
      mc.font = font; mc.textAlign = 'center'; mc.textBaseline = 'middle';
      mc.fillStyle = mc.strokeStyle = '#000';
      if (extra) { mc.lineWidth = extra; mc.lineJoin = 'round'; mc.strokeText(ch, N / 2, N / 2 + N * 0.04); }
      mc.fillText(ch, N / 2, N / 2 + N * 0.04);
      return mc.getImageData(0, 0, N, N).data;
    };
    const ink = document.createElement('canvas');
    ink.width = ink.height = N;
    const ic = ink.getContext('2d');
    const paint = () => {
      c.clearRect(0, 0, N, N);
      c.font = font; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = 'rgba(120,120,140,.22)';
      c.fillText(ch, N / 2, N / 2 + N * 0.04);
      c.drawImage(ink, 0, 0);
    };
    paint();
    let last = null;
    const at = (e) => { const r = cv.getBoundingClientRect(); return [((e.clientX - r.left) * N) / r.width, ((e.clientY - r.top) * N) / r.height]; };
    cv.onpointerdown = (e) => { cv.setPointerCapture(e.pointerId); last = at(e); };
    cv.onpointermove = (e) => {
      if (!last) return;
      const p = at(e);
      ic.strokeStyle = getComputedStyle(cv).color || '#4f46e5';
      ic.lineWidth = N * 0.075; ic.lineCap = ic.lineJoin = 'round';
      ic.beginPath(); ic.moveTo(...last); ic.lineTo(...p); ic.stroke();
      last = p;
      paint();
    };
    cv.onpointerup = cv.onpointercancel = () => { last = null; };
    body.querySelector('[data-c="clear"]').onclick = () => { ic.clearRect(0, 0, N, N); paint(); };
    body.querySelector('[data-c="check"]').onclick = (ev) => {
      const s = traceScore(mask(0), mask(N * 0.12), ic.getImageData(0, 0, N, N).data);
      if (!traceOk(s)) return h.no(ev.currentTarget);
      if (++g < x.glyphs.length) { h.say(t('activity.right')); setTimeout(step, 600); } else { h.ok(ev.currentTarget); h.done(); }
    };
  };
  h.want(null);
  step();
}

/** build: tap the pieces in order to make the word, number or sentence; extra pieces do not fit. */
function build(h) {
  const { x, body } = h;
  const all = shuffle([...x.pieces, ...(x.extra || [])].map((s, k) => [k, s]));
  const slots = document.createElement('div');
  slots.className = 'hand-slots';
  body.before(slots);
  let k = 0;
  const draw = () => {
    slots.innerHTML = x.pieces.map((p, i) => html`<span class="${i < k ? 'full' : ''}">${i < k ? p : ''}</span>`).join('');
  };
  const pieceOf = (v) => all.find(([n]) => String(n) === v)[1];
  draw();
  h.want(null);
  h.buttons(all, (v, b) => {
    if (pieceOf(v) !== x.pieces[k]) return h.no(b);
    b.disabled = true;
    b.classList.add('ok');
    k++;
    draw();
    if (k === x.pieces.length) {
      slots.insertAdjacentHTML('afterend', html`<p class="hand-made">${buildJoin(x)}</p>`);
      h.ok(null); h.done();
    }
  });
}

/** record: write down what the practical found (steppers, no typing); the chart draws itself. */
function record(h) {
  const { x, body, t } = h;
  const max = x.max || 20;
  const vals = x.fields.map(() => 0);
  const draw = () => {
    const top = Math.max(1, ...vals);
    body.innerHTML = html`<div class="hand-rec">${raw(x.fields.map((f, i) => html`<div class="hand-row"><span>${f}</span>
      <button type="button" class="btn ghost small" data-i="${i}" data-d="-1" aria-label="-">−</button><b>${vals[i]}</b>
      <button type="button" class="btn ghost small" data-i="${i}" data-d="1" aria-label="+">+</button></div>`).join(''))}</div>
      <div class="hand-bars" aria-hidden="true">${raw(x.fields.map((f, i) => html`<div><i style="height:${Math.round((vals[i] / top) * 100)}%"></i><span>${vals[i]}</span></div>`).join(''))}</div>
      <button type="button" class="btn small" data-c="done">${t('hands.saveRecord')}</button>`;
    body.querySelectorAll('[data-d]').forEach((b) => {
      b.onclick = () => { const i = Number(b.dataset.i); vals[i] = Math.min(max, Math.max(0, vals[i] + Number(b.dataset.d))); draw(); };
    });
    body.querySelector('[data-c="done"]').onclick = (ev) => {
      if (vals.every((v) => v === 0)) return h.no(ev.currentTarget);
      h.ok(ev.currentTarget); h.done();
    };
  };
  h.want(null);
  draw();
}

/** spot: tap every item that fits the question, then Check. */
function spot(h) {
  const { x, body, t } = h;
  const picked = new Set();
  body.innerHTML = html`<div class="act-opts hand-spot">${raw(x.items.map(([s], i) => html`<button type="button" class="btn ghost act-opt" data-i="${i}" aria-pressed="false">${raw(h.label(s))}</button>`).join(''))}</div>
    <button type="button" class="btn small" data-c="check" style="margin-top:8px">${t('hands.check')}</button>`;
  body.querySelectorAll('[data-i]').forEach((b) => {
    b.onclick = () => {
      const i = Number(b.dataset.i);
      if (picked.has(i)) picked.delete(i); else picked.add(i);
      b.classList.toggle('on', picked.has(i));
      b.setAttribute('aria-pressed', String(picked.has(i)));
    };
  });
  h.want(null);
  body.querySelector('[data-c="check"]').onclick = (ev) => {
    if (!spotRight(x.items, picked)) return h.no(ev.currentTarget);
    body.querySelectorAll('[data-i]').forEach((b) => { b.disabled = true; if (picked.has(Number(b.dataset.i))) b.classList.add('ok'); });
    h.ok(null); h.done();
  };
}

export const HANDS = { label, trace, build, record, spot };
