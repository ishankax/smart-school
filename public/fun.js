// Fun and comfort layer: sounds and vibration, confetti, level-ups, background photo, text size, welcome tour.
// School settings (ui.sounds, ui.celebrations, ui.tour, ui.background, ui.textSize) set the defaults; each
// person's own choices on this device (localStorage) win where it is theirs to choose.
import { t } from './i18n.js';
import { html, raw, openSheet, closeSheet, icon, PICS } from './ui.js';
import { xpOf, levelFor } from './explore/xp.js';

export const prefs = {
  get: (k) => localStorage.getItem(`pref:${k}`),
  set: (k, v) => (v == null ? localStorage.removeItem(`pref:${k}`) : localStorage.setItem(`pref:${k}`, v)),
};
let S = {};
const on = (k) => S[k] !== false;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export const TEXT_SIZES = { s: 0.9, m: 1, l: 1.15, xl: 1.3 };
export const BACKGROUNDS = ['none', 'sky/rainbow', 'plants/tea', 'plants/paddy', 'animals/peacock', 'sky/sun', 'transport/train', 'plants/bo-tree', 'animals/elephant'];

// Text size and background photo, from this device's choice or the school's default.
export function applyLook(settings) {
  S = settings || {};
  const r = document.documentElement;
  r.style.setProperty('--zoom', TEXT_SIZES[prefs.get('textSize') || S['ui.textSize']] || 1);
  const bg = prefs.get('bg') || S['ui.background'] || 'none';
  if (bg !== 'none' && BACKGROUNDS.includes(bg)) { r.dataset.bg = bg; r.style.setProperty('--bgphoto', `url(${PICS}${bg}.jpg?v=2)`); }
  else delete r.dataset.bg;
}

let ac;
const NOTES = { good: [660, 880], bad: [196, 165], win: [523, 659, 784, 1047], level: [392, 523, 659, 784, 1047, 1319], tap: [520] };
// A short tune for good, bad, win, level and tap, plus a matching buzz on phones.
export function sfx(kind) {
  if (!on('ui.sounds')) return;
  if (prefs.get('sound') !== 'off') {
    try {
      ac ??= new AudioContext();
      (NOTES[kind] || NOTES.tap).forEach((f, i) => {
        const o = ac.createOscillator(), g = ac.createGain(), t0 = ac.currentTime + i * 0.1;
        o.type = kind === 'bad' ? 'square' : 'triangle'; o.frequency.value = f; o.connect(g); g.connect(ac.destination);
        g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(kind === 'bad' ? 0.06 : 0.18, t0 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.28); o.start(t0); o.stop(t0 + 0.3);
      });
    } catch { /* no audio on this device */ }
  }
  if (prefs.get('vibrate') !== 'off' && navigator.vibrate) navigator.vibrate(kind === 'bad' ? [60, 40, 60] : kind === 'good' || kind === 'tap' ? 20 : [30, 30, 30, 30, 60]);
}

// A burst of confetti over the whole page.
export function celebrate(n = 48) {
  if (!on('ui.celebrations') || calm()) return;
  const d = document.createElement('div');
  d.className = 'confetti';
  d.setAttribute('aria-hidden', 'true');
  d.innerHTML = Array.from({ length: n }, (_, i) => `<i style="left:${Math.random() * 100}%;animation-delay:${(i % 16) * 0.05}s;background:var(--t${(i % 6) + 1})"></i>`).join('');
  document.body.append(d);
  setTimeout(() => d.remove(), 3500);
}

// Remembers the level this device last showed; a higher one gets a pop-up, confetti and a tune.
export function levelUp(total, uid) {
  const lv = levelFor(xpOf(total)).level, key = `lvl:${uid}`;
  const was = Number(localStorage.getItem(key) || 0);
  localStorage.setItem(key, String(lv));
  if (!was || lv <= was || !on('ui.celebrations')) return lv;
  const p = openSheet(html`<div class="level-pop"><div class="level-badge">${lv}</div><h2>${t('xp.levelUp')}</h2>
    <p class="soft">${t('xp.levelNow', { n: lv })}</p><button type="button" class="btn" id="lv-ok">${t('act.ok')}</button></div>`);
  p.querySelector('#lv-ok').onclick = closeSheet;
  celebrate(90); sfx('level');
  return lv;
}

// Level card: big level number, XP bar and how far to the next level.
export function levelCard(total) {
  const xp = xpOf(total), l = levelFor(xp);
  return raw(html`<a class="card level-card" href="#/scores"><div class="level-badge">${l.level}</div>
    <div class="grow"><b>${t('xp.level', { n: l.level })}</b><div class="xp-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${l.pct}"><span style="width:${l.pct}%"></span></div>
    <span class="small soft">${t('xp.toNext', { xp, next: l.to })}</span></div></a>`);
}

// First sign-in on this device: a few steps that light up the places to go.
const STEPS = [['#ribbon', 'tour.ribbon'], ['#nav', 'tour.nav'], ['#ribbon a[href="#/settings"]', 'tour.look'], [null, 'tour.done']];
export function tour(uid, force = false) {
  const key = `tour:${uid}`;
  if (!force && (!on('ui.tour') || localStorage.getItem(key))) return;
  localStorage.setItem(key, '1');
  let i = 0;
  const step = () => {
    document.querySelectorAll('.tour-spot,.tour-up').forEach((e) => e.classList.remove('tour-spot', 'tour-up'));
    if (i >= STEPS.length) return closeSheet();
    const [sel, msg] = STEPS[i];
    const el = sel && document.querySelector(sel);
    if (sel && (!el || !el.offsetParent)) { i++; return step(); }
    // Lift the sticky bar holding the target above the dimmed backdrop.
    el?.classList.add('tour-spot'); el?.closest('#ribbon,#nav')?.classList.add('tour-up'); el?.scrollIntoView?.({ block: 'nearest', inline: 'center' });
    const p = openSheet(html`<div class="tour"><span class="small soft">${i + 1} / ${STEPS.length}</span><p style="font-size:18px">${t(msg)}</p>
      <div class="row"><button type="button" class="btn ghost" id="tour-skip">${t('tour.skip')}</button>
      <button type="button" class="btn" id="tour-next">${icon.right}${t(i === STEPS.length - 1 ? 'tour.start' : 'tour.next')}</button></div></div>`);
    p.querySelector('#tour-next').onclick = () => { i++; step(); };
    p.querySelector('#tour-skip').onclick = () => { i = STEPS.length; step(); };
  };
  step();
}
