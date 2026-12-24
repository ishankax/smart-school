// Small DOM helpers shared by the views.
import { t } from './i18n.js';

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

// Tagged template that escapes every value except ones wrapped in raw().
export const raw = (s) => ({ __raw: String(s) });
export function html(strings, ...vals) {
  return strings.reduce((out, s, i) => {
    if (i === 0) return s;
    const v = vals[i - 1];
    const str = Array.isArray(v) ? v.map((x) => (x?.__raw ?? esc(x))).join('') : v?.__raw ?? esc(v);
    return out + str + s;
  }, '');
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const initials = (name) => (String(name || '?').trim().split(/\s+/).map((w) => [...w][0]).join('').slice(0, 2) || '?');

let toastTimer;
export function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('on'), 3200);
}

// API error to a sentence for the person: our own string when we have one, else the server's message.
export function errText(e) {
  const k = `err.${e?.error}`;
  const s = t(k);
  return s !== k ? s : e?.message || t('err.generic');
}

// Bottom sheet. Returns the panel element; close() hides it and restores focus.
let lastFocus;
export function openSheet(inner) {
  const sheet = $('#sheet');
  lastFocus = document.activeElement;
  sheet.innerHTML = `<div class="panel" role="dialog" aria-modal="true">${inner}</div>`;
  sheet.hidden = false;
  sheet.onclick = (ev) => { if (ev.target === sheet) closeSheet(); };
  sheet.onkeydown = (ev) => { if (ev.key === 'Escape') closeSheet(); };
  const panel = sheet.firstElementChild;
  (panel.querySelector('input,button,select') || panel).focus();
  return panel;
}
export function closeSheet() {
  const sheet = $('#sheet');
  sheet.hidden = true;
  sheet.innerHTML = '';
  lastFocus?.focus?.();
}

// Runs an async action from a form or button: disables it, shows errors in `errEl` or a toast.
export async function busy(btn, fn, errEl) {
  if (btn) btn.disabled = true;
  if (errEl) errEl.textContent = '';
  try {
    return await fn();
  } catch (e) {
    if (errEl) errEl.textContent = errText(e);
    else toast(errText(e));
  } finally {
    if (btn) btn.disabled = false;
  }
}

export const formData = (form) => Object.fromEntries(new FormData(form).entries());

// Reads a word aloud in the page language, when the browser can.
export function speak(text, lang) {
  if (!('speechSynthesis' in window) || !text) return false;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = { si: 'si-LK', ta: 'ta-LK', en: 'en-GB' }[lang] || 'si-LK';
  u.rate = 0.9;
  speechSynthesis.speak(u);
  return true;
}

const P = (d, extra = '') => raw(`<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${d}</svg>`);
export const icon = {
  home: P('<path d="M4 11l8-7 8 7v9H4z"/>'),
  book: P('<path d="M3 5c3-1 6-1 9 1 3-2 6-2 9-1v14c-3-1-6-1-9 1-3-2-6-2-9-1z"/><path d="M12 6v14"/>'),
  map: P('<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>'),
  people: P('<circle cx="9" cy="8" r="3.5"/><path d="M2 20c1-3.5 3.5-5 7-5s6 1.5 7 5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 15c2 .7 3.3 2.3 4 5"/>'),
  user: P('<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>'),
  shield: P('<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>'),
  plus: P('<path d="M12 5v14M5 12h14"/>'),
  link: P('<path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/>'),
  speak: P('<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 8a5 5 0 0 1 0 8M19 5a9 9 0 0 1 0 14"/>'),
  ok: P('<path d="M5 12l5 5 9-10"/>'),
  no: P('<path d="M6 6l12 12M18 6L6 18"/>'),
  left: P('<path d="M15 5l-7 7 7 7"/>'),
  right: P('<path d="M9 5l7 7-7 7"/>'),
  search: P('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>'),
  swap: P('<path d="M7 7h11l-3-3M17 17H6l3 3"/>'),
  print: P('<path d="M7 9V3h10v6M7 17H4v-7h16v7h-3"/><path d="M7 14h10v7H7z"/>'),
  num: P('<path d="M5 7h3v10M14 7h4l-4 10h5"/>'),
  leaf: P('<path d="M5 19C5 9 11 5 20 4c0 9-4 15-14 15"/><path d="M5 19l7-7"/>'),
  lotus: P('<path d="M12 4c2 3 2 7 0 11-2-4-2-8 0-11z"/><path d="M4 9c4 0 7 3 8 6-4 0-7-2-8-6zM20 9c-4 0-7 3-8 6 4 0 7-2 8-6z"/><path d="M4 18h16"/>'),
  globe: P('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>'),
  star: P('<path d="M12 3l2.7 5.8 6.3.7-4.7 4.3 1.3 6.2L12 17l-5.6 3 1.3-6.2L3 9.5l6.3-.7z"/>'),
};

// Subject id (from the curriculum) to an icon.
export const subjectIcon = (s) => ({ mathematics: icon.num, 'mother-tongue': icon.book, environment: icon.leaf, english: icon.globe,
  buddhism: icon.lotus, saivism: icon.lotus, christianity: icon.star, catholicism: icon.star, islam: icon.star }[s] || icon.book);

// Photo art for tiles: openly licensed Wikimedia Commons pictures already in our public bucket (see pictures.json).
export const PICS = 'https://files.eschool.edu.lk/pics/';
// What goes inside <span class="avatar">: the user's animal photo, else their initials.
export const face = (u) => (u?.avatar ? raw(html`<img src="${PICS}animals/${u.avatar}.jpg?v=2" alt="">`) : initials(u?.name));
export const art = (p) => raw(html`<img class="art" src="${PICS}${p}.jpg?v=2" alt="" loading="lazy" width="480" height="320">`);
export const subjectPhoto = (s) => ({ mathematics: 'school/abacus', "combined-maths": 'school/calculator', "mother-tongue": 'school/book', english: 'school/alphabet', "second-language": 'school/alphabet', tamil: 'school/alphabet', environment: 'land/forest', science: 'school/microscope', physics: 'school/magnet', chemistry: 'school/test-tube', biology: 'insects/butterfly', agriculture: 'plants/paddy', history: 'places/sigiriya', geography: 'school/world-map', ict: 'school/computer', commerce: 'school/coins', accounting: 'school/calculator', economics: 'school/coins', "business-studies": 'school/calculator', buddhism: 'places/dalada', saivism: 'places/kovil', christianity: 'places/church', catholicism: 'places/church', islam: 'places/mosque', art: 'school/paintbrush', music: 'school/violin', dancing: 'school/kandyan-dance', health: 'school/stethoscope', general: 'school/book' }[s] || 'school/book');

// School order for subjects: core subjects first, then religion.
const ORDER = ['mathematics', 'mother-tongue', 'environment', 'english', 'buddhism', 'saivism', 'christianity', 'catholicism', 'islam', 'general'];
const rank = (s) => (ORDER.includes(s) ? ORDER.indexOf(s) : ORDER.length);
export const bySubject = (a, b) => rank(a.subject) - rank(b.subject) || a.subject.localeCompare(b.subject);

// Badges and streak strip for a pupil (from GET /api/users/:id/progress). Earned badges show their photo;
// locked ones are grey. Tapping a badge says what it is for.
const BADGE_PHOTO = { 'first-page': 'school/book', 'pages-50': 'school/library', 'pages-200': 'school/trophy', 'first-lesson': 'school/notebook', 'lessons-10': 'sky/star', 'first-game': 'school/jigsaw', 'games-20': 'school/chess', 'three-stars': 'sky/star', 'all-games': 'school/trophy', 'streak-3': 'sky/sunrise', 'streak-7': 'sky/sun' };
export function badgeStrip(p, t) {
  if (!p?.badges) return '';
  const got = new Set(p.badges);
  return html`<div class="badges" role="list">
    ${p.streak ? raw(html`<span class="streak" role="listitem">${icon.star}<b>${p.streak}</b> ${t('badges.streak', { n: p.streak })}</span>`) : ''}
    ${Object.keys(BADGE_PHOTO).map((b) => raw(html`<button type="button" role="listitem" class="badge ${got.has(b) ? 'got' : ''}" data-badge="${b}"
      title="${t(`badge.${b}`)}" aria-label="${t(`badge.${b}`)}${got.has(b) ? '' : `: ${t('badges.locked')}`}"><img src="${PICS}${BADGE_PHOTO[b]}.jpg?v=2" alt="" loading="lazy"></button>`))}</div>`;
}
export function wireBadges(root, t) {
  root.querySelectorAll('[data-badge]').forEach((b) => (b.onclick = () => toast(`${t(`badge.${b.dataset.badge}`)}${b.classList.contains('got') ? '' : ` (${t('badges.locked')})`}`)));
}
