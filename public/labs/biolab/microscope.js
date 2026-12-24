// The school microscope: a side drawing (tappable parts, coarse and fine knobs usable by tap and arrow keys), the
// round eyepiece view (specimen at true scale, blurred by the focus), objective buttons, sliders and readings.
// Redraws only on input; the specimen is rebuilt only when the slide or the lens changes.
import { svg, range, fmt, nums } from '../index.js';
import { OBJECTIVES, totalMag, fov, blur, bestFocus, sharp, focusState, coarseAllowed, brightness, SLIDES, estimate, COARSE, FINE } from './logic.js';
import { field } from './slides.js';

const K400 = 190 / (fov(400) * 1000); // px per micrometre at 400x
// Side drawing parts in a 120 x 200 box; the stage moves with the focus.
const DRAWING = {
  base: '<path d="M14 194h84l-6-12H22z" fill="#475569"/>',
  arm: '<path d="M88 182C104 140 100 70 72 34" fill="none" stroke="#64748b" stroke-width="13" stroke-linecap="round"/>',
  eyepiece: '<rect x="37" y="4" width="14" height="16" rx="2" fill="#334155"/>',
  nosepiece: '<path d="M30 78q14-10 28 0z" fill="#475569"/><rect x="36" y="20" width="16" height="52" fill="#94a3b8"/>',
  mirror: '<ellipse cx="44" cy="166" rx="13" ry="5" fill="#cbd5e1" stroke="#475569" stroke-width="2" transform="rotate(-18 44 166)"/>',
};
export function microscope(box, { t, st, slides = Object.keys(SLIDES), onChange = () => {} }) {
  const L = (k) => t(`lab.biolab.${k}`);
  box.innerHTML = `<div class="bio-view"></div><div class="bio-close" hidden><div class="bio-close-svg"></div><p class="small soft">${L('closeup')}</p></div>
    <div class="lab-nums" id="nums" aria-live="polite"></div><p class="lab-say bio-warn" aria-live="assertive"></p>
    <div class="lab-row bio-slides" role="group" aria-label="${L('pickSlide')}" ${slides.length > 1 ? '' : 'hidden'}>${slides.map((s) =>
      `<button type="button" class="btn small ghost" data-slide="${s}">${L(`slide.${s}`)}</button>`).join('')}</div>
    <div class="lab-row" role="group" aria-label="${L('obj')}">${OBJECTIVES.map((o) => `<button type="button" class="btn small ghost" data-obj="${o}">${o}x</button>`).join('')}</div>
    <div class="bio-bench"><div class="bio-draw"></div><div class="bio-ctl">${range('bio-coarse', L('part.coarse'), ...COARSE, 1, st.coarse)}
      ${range('bio-fine', L('part.fine'), ...FINE, 0.1, st.fine)}${range('bio-light', L('light'), 0, 100, 5, st.light)}</div></div>
    <p class="small soft bio-part" aria-live="polite">${L('tapPart')}</p>
    <div class="bio-measure"><p class="bio-ask"></p><div class="lab-row"><input type="text" inputmode="numeric" class="bio-across" aria-label="${L('measure.ask')}">
      <button type="button" class="btn small">${L('measure.go')}</button></div><p class="bio-est" aria-live="polite"></p></div>`;
  const q = (s) => box.querySelector(s);
  const view = svg('svg', { viewBox: '0 0 200 200', role: 'img', 'aria-label': L('view') });
  view.innerHTML = `<defs><clipPath id="bv-clip"><circle cx="100" cy="100" r="95"/></clipPath><filter id="bv-blur" x="-5%" y="-5%" width="110%" height="110%">
    <feGaussianBlur stdDeviation="0"/></filter></defs><rect width="200" height="200" rx="18" fill="#0b0f14"/><g clip-path="url(#bv-clip)">
    <g filter="url(#bv-blur)" class="bv-spec"></g><circle class="bv-dim" cx="100" cy="100" r="95" fill="#000" opacity="0"/></g>
    <circle cx="100" cy="100" r="95" fill="none" stroke="#1f2937" stroke-width="3"/>`;
  q('.bio-view').append(view);
  const draw = svg('svg', { viewBox: '0 0 120 200', role: 'group', 'aria-label': L('scope') });
  q('.bio-draw').append(draw);
  let warn = '', built = '';
  const pos = () => st.coarse + st.fine / 10;
  const knob = (part, cx, cy, r) => `<g class="bio-knob" data-part="${part}" role="slider" tabindex="0" aria-label="${L(`part.${part}`)}"
    aria-valuemin="${part === 'coarse' ? COARSE[0] : FINE[0]}" aria-valuemax="${part === 'coarse' ? COARSE[1] : FINE[1]}" aria-valuenow="${st[part]}">
    <circle class="hit" cx="${cx}" cy="${cy}" r="20" fill="transparent"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="#1e293b" stroke="#94a3b8" stroke-width="2"/>
    <path d="M${cx} ${cy - r + 3}v${2 * r - 6}" stroke="#94a3b8" stroke-width="2"/></g>`;
  const drawScope = () => {
    const y = 124 - pos() * 1.6, len = { 4: 8, 10: 13, 40: 21 }[st.obj], ray = brightness(st.light);
    draw.innerHTML = `<path d="M44 160V${y + 4}" stroke="#facc15" stroke-width="5" opacity="${0.15 + ray * 0.6}"/>
      ${Object.entries(DRAWING).map(([p, s]) => `<g data-part="${p}"><title>${L(`part.${p}`)}</title>${s}</g>`).join('')}
      <g data-part="objective"><title>${L('part.objective')}</title><rect x="40" y="76" width="8" height="${len}" rx="2" fill="#e2e8f0" stroke="#334155" stroke-width="1.5"/>
      <rect x="28" y="74" width="6" height="9" transform="rotate(35 31 78)" fill="#cbd5e1"/><rect x="55" y="74" width="6" height="9" transform="rotate(-35 58 78)" fill="#cbd5e1"/></g>
      <g data-part="stage"><title>${L('part.stage')}</title><rect x="8" y="${y}" width="74" height="7" rx="2" fill="#334155"/><path d="M84 ${y + 3}h8" stroke="#64748b" stroke-width="5"/></g>
      <g data-part="clip"><title>${L('part.clip')}</title><rect x="20" y="${y - 4}" width="48" height="4" fill="#bae6fd" stroke="#0369a1" stroke-width=".8"/><path d="M14 ${y - 2}h10M64 ${y - 2}h10" stroke="#0f172a" stroke-width="2.5"/></g>
      ${knob('coarse', 96, 118, 12)}${knob('fine', 96, 162, 8)}`;
  };
  const rebuild = () => {
    const key = `${st.slide}.${st.obj}`;
    if (key === built) return;
    built = key;
    const k = K400 * (totalMag(st.obj) / 400), f = field(st.slide, k, 'bv-pat');
    q('.bv-spec').innerHTML = f.defs + f.body;
    const c = st.slide === 'blood' && st.obj === 40;
    if (c && !q('.bio-close-svg').firstChild) {
      const z = field('blood', 3.2, 'bz-pat');
      q('.bio-close-svg').innerHTML = `<svg viewBox="40 40 120 120" role="img" aria-label="${L('closeup')}"><defs>${z.defs}<clipPath id="bz-clip"><circle cx="100" cy="100" r="58"/></clipPath></defs><g clip-path="url(#bz-clip)">${z.body}</g><circle cx="100" cy="100" r="58" fill="none" stroke="#1f2937" stroke-width="2"/></svg>`;
    }
  };
  const info = () => {
    const b = blur(st.coarse, st.fine, bestFocus(st.slide, st.obj)), light = brightness(st.light);
    return { blur: b, sharp: sharp(b) && light >= 0.35, dark: light < 0.35 };
  };
  const redraw = () => {
    rebuild();
    const { blur: b, sharp: ok, dark } = info(), mag = totalMag(st.obj), mm = fov(mag);
    view.querySelector('feGaussianBlur').setAttribute('stdDeviation', fmt(b, 2));
    view.querySelector('.bv-dim').setAttribute('opacity', fmt((1 - brightness(st.light)) * 0.92, 2));
    q('.bio-close').hidden = !(st.slide === 'blood' && st.obj === 40 && ok);
    box.querySelectorAll('[data-obj]').forEach((x) => { const on = Number(x.dataset.obj) === st.obj; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); });
    box.querySelectorAll('[data-slide]').forEach((x) => { const on = x.dataset.slide === st.slide; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); });
    for (const id of ['coarse', 'fine', 'light']) { q(`#bio-${id}`).value = st[id]; q(`#bio-${id}-v`).textContent = id === 'light' ? `${st.light}%` : fmt(st[id], 1); }
    q('.bio-warn').textContent = warn;
    nums(box, [[L('mag'), `${mag}x`], [L('fov'), `${fmt(mm, 2)} mm (${fmt(mm * 1000, 0)} µm)`], [L('focus'), dark ? L('dark') : L(focusState(b))]]);
    const s = SLIDES[st.slide], fit = mm / s.size;
    q('.bio-ask').textContent = st.slide === 'blood' ? t('lab.biolab.measure.blood', { n: fmt(fit, 0), um: fmt(s.size * 1000, 1) }) : L(`measure.${st.slide}`);
    q('.bio-measure .lab-row').hidden = st.slide === 'blood';
    drawScope();
    onChange(st, { blur: b, sharp: ok });
  };
  const set = (part, v) => {
    if (part === 'coarse' && !coarseAllowed(st.obj)) { warn = L('noCoarse'); return redraw(); }
    const [a, b] = part === 'coarse' ? COARSE : FINE;
    st[part] = Math.round(Math.min(b, Math.max(a, v)) * 10) / 10;
    warn = '';
    redraw();
  };
  q('#bio-coarse').oninput = (e) => set('coarse', Number(e.target.value));
  q('#bio-fine').oninput = (e) => set('fine', Number(e.target.value));
  q('#bio-light').oninput = (e) => { st.light = Number(e.target.value); warn = ''; redraw(); };
  box.querySelectorAll('[data-obj]').forEach((x) => (x.onclick = () => { st.obj = Number(x.dataset.obj); warn = ''; redraw(); }));
  box.querySelectorAll('[data-slide]').forEach((x) => (x.onclick = () => setSlide(x.dataset.slide)));
  const step = (part) => (part === 'coarse' ? 1 : 0.5);
  draw.onclick = (e) => {
    const g = e.target.closest('[data-part]');
    if (!g) return;
    const p = g.dataset.part;
    q('.bio-part').textContent = L(`part.${p}`);
    if (p === 'coarse' || p === 'fine') {
      const r = g.querySelector('.hit').getBoundingClientRect();
      set(p, st[p] + (e.clientY < r.top + r.height / 2 ? step(p) : -step(p)));
      box.querySelector(`.bio-knob[data-part="${p}"]`)?.focus();
    }
  };
  draw.onkeydown = (e) => {
    const p = e.target.closest?.('.bio-knob')?.dataset.part, d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
    if (!p || !d) return;
    e.preventDefault();
    set(p, st[p] + d * step(p));
    box.querySelector(`.bio-knob[data-part="${p}"]`)?.focus();
  };
  q('.bio-measure .btn').onclick = () => {
    const v = Number(q('.bio-across').value.trim()), s = SLIDES[st.slide];
    q('.bio-est').textContent = Number.isInteger(v) && v >= 1 && v <= 100
      ? `${t('lab.biolab.measure.est', { mm: fmt(estimate(fov(totalMag(st.obj)), v), 3), um: fmt(estimate(fov(totalMag(st.obj)), v) * 1000, 0) })} ${t('lab.biolab.measure.real', { um: fmt(s.size * 1000, 1) })}`
      : L('measure.bad');
  };
  const setSlide = (id) => {
    if (id !== st.slide) { st.slide = id; st.obj = 4; warn = L('lowFirst'); q('.bio-est').textContent = ''; }
    redraw();
  };
  redraw();
  return { setSlide, redraw, info };
}
