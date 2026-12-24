// Picture helpers for the primary labs: photos from /explore/pictures.json with names in si, ta and en.
import { loadPics } from '../activities/index.js';
import { PICS, esc } from '../ui.js';

export { loadPics };
export const picUrl = (p) => PICS + p.img.slice(5);
export const setOf = (p) => p.img.split('/')[1];
export const nameOf = (p, lang) => p[lang] || p.en;
export const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
export const pick = (a, n) => shuffle(a).slice(0, n);
/** A tappable picture card; the name shows only when `named`. */
export const picBtn = (p, lang, attrs = '', named = true, big = false) =>
  `<button class="btn ghost act-opt" ${attrs}><img class="act-pic${big ? ' big' : ''}" src="${picUrl(p)}" alt="${named ? '' : esc(nameOf(p, lang))}" loading="lazy">${named ? `<span>${esc(nameOf(p, lang))}</span>` : ''}</button>`;
/** Marks a tapped option right (green) or wrong (shake). */
export const mark = (b, ok) => { b.classList.remove('ok', 'no'); void b.offsetWidth; b.classList.add(ok ? 'ok' : 'no'); };
/** Word language buttons (si, ta, en) in `host`, so an English lesson can practise English words in any app language. */
export const wordLangs = (host, lang, on) => {
  host.innerHTML = [['si', 'සිංහල'], ['ta', 'தமிழ்'], ['en', 'English']].map(([k, n]) => `<button class="btn small ${k === lang ? 'on' : 'ghost'}" data-wl="${k}" lang="${k}">${n}</button>`).join('');
  host.querySelectorAll('[data-wl]').forEach((b) => (b.onclick = () => {
    host.querySelectorAll('[data-wl]').forEach((x) => { x.classList.toggle('on', x === b); x.classList.toggle('ghost', x !== b); });
    on(b.dataset.wl);
  }));
};
