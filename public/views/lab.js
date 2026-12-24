// Visual labs: #/lab lists them (a student sees their grade's), #/lab/<id> opens one.
import { html, raw, icon, speak } from '../ui.js';
import { t, lang } from '../i18n.js';
import { LABS, labName } from '../labs/index.js';

export default async function labView({ main, args, state, isChild }) {
  const [id] = args;
  const lab = LABS.find((l) => l.id === id);
  if (!lab) {
    const grade = state.me?.user?.grade;
    const list = grade ? LABS.filter((l) => l.grades.includes(grade)) : LABS;
    main.innerHTML = html`<h1>${t('lab.title')}</h1><p class="soft">${t('lab.lead')}</p>
      <div class="tiles">${list.map((l) => raw(html`<a class="tile" href="#/lab/${l.id}"><span class="ico">${raw(ICONS[l.id] || ICONS.phet)}</span>
        <b>${labName(t, l)}</b><span class="small">${t(l.phet ? 'lab.phet.short' : `lab.${l.id}.short`)}</span></a>`))}</div>`;
    return;
  }
  const how = lab.phet ? 'lab.phet.how' : `lab.${lab.id}.how`;
  main.innerHTML = html`<a class="small" href="#/lab">${t('lab.all')}</a>
    <div class="sec"><h1 style="margin:0">${labName(t, lab)}</h1>
      <button class="icon-btn" id="say" aria-label="${t('student.readAloud')}">${icon.speak}</button></div>
    <p class="soft">${t(how)}</p>
    <section class="card lab" id="stage"></section>`;
  main.querySelector('#say').onclick = () => speak(t(how), lang);
  const mod = await import(`../labs/${lab.phet ? 'phet' : lab.id}.js`);
  mod.default(main.querySelector('#stage'), { t, lang, child: isChild?.(), lab });
}

const ICONS = {
  listen: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 8a5 5 0 0 1 0 8"/></svg>',
  wordbuild: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="8" width="6" height="8"/><rect x="9" y="8" width="6" height="8"/><rect x="16" y="8" width="6" height="8"/></svg>',
  firstletter: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 20L12 4l7 16M8 14h8"/></svg>',
  sentence: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 7h18M3 12h12M3 17h15"/></svg>',
  story: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="5" width="6" height="6"/><rect x="9" y="5" width="6" height="6"/><rect x="16" y="5" width="6" height="6"/><path d="M4 16h16"/></svg>',
  picsort: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 4h7v7H3zM14 13h7v7h-7z"/><path d="M14 7h7M3 17h7"/></svg>',
  counting: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><circle cx="6" cy="8" r="2"/><circle cx="12" cy="8" r="2"/><circle cx="18" cy="8" r="2"/><path d="M8 18h8"/></svg>',
  hundred: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18"/><path d="M9 3v18M15 3v18M3 9h18M3 15h18"/></svg>',
  compare: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 6l-6 6 6 6M15 6l6 6-6 6"/></svg>',
  ordinal: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 21V4l12 4-12 4"/></svg>',
  takeaway: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><circle cx="8" cy="12" r="4"/><path d="M14 12h7"/></svg>',
  capacity: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 3h12l-1 18H7z"/><path d="M6.5 12h11"/></svg>',
  calendar: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  lengths: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h8M3 12h13M3 18h18"/></svg>',
  goodhabits: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21s-7-4.5-7-10a4 4 0 0 1 7-2 4 4 0 0 1 7 2c0 5.5-7 10-7 10z"/></svg>',
  festivals: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2l2 6h6l-5 4 2 6-5-4-5 4 2-6-5-4h6z"/></svg>',
  worship: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2l8 7H4zM6 9v12h12V9M10 21v-6h4v6"/></svg>',
  feelings: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01"/></svg>',
  roadsafety: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><rect x="8" y="2" width="8" height="20" rx="2"/><circle cx="12" cy="7" r="2"/><circle cx="12" cy="13" r="2"/></svg>',
  colours: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><circle cx="8" cy="9" r="4"/><circle cx="16" cy="9" r="4"/><circle cx="12" cy="16" r="4"/></svg>',
  rhythm: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>',
  helpers: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="7" r="4"/><path d="M4 21v-2a6 6 0 0 1 16 0v2M10 15h4"/></svg>',
  placevalue: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="9" height="9"/><path d="M15 3v9M18 3v9M21 3v9"/><rect x="4" y="16" width="3" height="3"/><rect x="9" y="16" width="3" height="3"/></svg>',
  tenframe: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="6" width="20" height="12"/><path d="M6 6v12M10 6v12M14 6v12M18 6v12M2 12h20"/></svg>',
  arrays: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><circle cx="6" cy="6" r="1.5"/><circle cx="12" cy="6" r="1.5"/><circle cx="18" cy="6" r="1.5"/><circle cx="6" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="18" cy="12" r="1.5"/><circle cx="6" cy="18" r="1.5"/><circle cx="12" cy="18" r="1.5"/><circle cx="18" cy="18" r="1.5"/></svg>',
  patterns: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><circle cx="5" cy="12" r="3"/><rect x="9" y="9" width="6" height="6"/><circle cx="20" cy="12" r="3"/></svg>',
  symmetry: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2v20" stroke-dasharray="2 2"/><path d="M10 6L4 12l6 6zM14 6l6 6-6 6z"/></svg>',
  area: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18"/><path d="M9 3v18M15 3v18M3 9h18M3 15h18"/></svg>',
  angles: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 20h18M3 20L17 5"/><path d="M9 20a6 6 0 0 0-2-4.5"/></svg>',
  solids: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2l9 5v10l-9 5-9-5V7z"/><path d="M12 12l9-5M12 12v10M12 12L3 7"/></svg>',
  pictogram: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
  shadows: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><circle cx="6" cy="6" r="3"/><path d="M14 20V10M14 20h8"/></svg>',
  weather: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 16a4 4 0 0 1 0-8 5 5 0 0 1 10 1 3 3 0 0 1 0 6z"/><path d="M8 19l-1 3M12 19l-1 3M16 19l-1 3"/></svg>',
  floatsink: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12c3 2 5 2 8 0s5-2 8 0 4 2 4 2"/><rect x="5" y="7" width="5" height="4"/><circle cx="16" cy="19" r="2.5"/></svg>',
  foodplate: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/></svg>',
  lifecycle: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 12a8 8 0 1 1-3-6.2"/><path d="M20 3v5h-5"/></svg>',
  senses: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  body: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="4" r="2.5"/><path d="M12 7v8M6 10h12M12 15l-4 7M12 15l4 7"/></svg>',
  numberline: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 16h20M5 13v6M12 13v6M19 13v6"/><path d="M5 10c2-5 5-5 7 0"/></svg>',
  shapes: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 3l5 8H2z"/><rect x="13" y="13" width="8" height="8"/><circle cx="7" cy="17" r="4"/></svg>',
  balance: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3v18M7 21h10M4 7h16M4 7l-3 7h6zM20 7l-3 7h6z"/></svg>',
  clock: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  water: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"/></svg>',
  fractions: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 3v9l6.4 6.4M12 12l-6.4 6.4"/></svg>',
  plants: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21V10M12 14c-5 0-7-3-7-7 5 0 7 3 7 7zM12 12c0-4 2-7 7-7 0 4-2 7-7 7zM7 21h10"/></svg>',
  circuit: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 8h5M15 8h5v9H4V8"/><circle cx="12" cy="8" r="3"/></svg>',
  money: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="12" r="6"/><rect x="13" y="6" width="9" height="12" rx="1"/></svg>',
  measure: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="8" width="20" height="8" rx="1"/><path d="M6 8v4M10 8v3M14 8v4M18 8v3"/></svg>',
  forces: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12h9M8 8l4 4-4 4"/><rect x="13" y="7" width="9" height="10" rx="1"/></svg>',
  pendulum: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 3h12M12 3l4 12"/><circle cx="16.5" cy="17" r="3"/></svg>',
  waves: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12c2.5-6 5-6 7.5 0s5 6 7.5 0 3-4 5-2"/></svg>',
  optics: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><ellipse cx="12" cy="12" rx="3" ry="9"/><path d="M2 8h10l10 8M2 16h10l10-8"/></svg>',
  ohm: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12h4l2-4 3 8 3-8 3 8 2-4h3"/></svg>',
  density: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 6v14h16V6M4 12h16"/><rect x="9" y="8" width="6" height="6"/></svg>',
  levers: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 14l20-4M12 12l-3 8h6z"/><rect x="3" y="7" width="4" height="4"/></svg>',
  heat: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 14V4a2 2 0 0 1 4 0v10a4 4 0 1 1-4 0zM12 10v7"/></svg>',
  atom: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="2"/><ellipse cx="12" cy="12" rx="10" ry="4"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(120 12 12)"/></svg>',
  periodic: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="4" width="6" height="6"/><rect x="16" y="4" width="6" height="6"/><rect x="2" y="14" width="6" height="6"/><rect x="9" y="14" width="6" height="6"/><rect x="16" y="14" width="6" height="6"/></svg>',
  ph: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 2v14a3 3 0 0 0 6 0V2M8 2h8M9 10h6"/></svg>',
  gas: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="16" rx="1"/><path d="M15 4v16"/><circle cx="7" cy="9" r="1"/><circle cx="10" cy="14" r="1"/><circle cx="7" cy="16" r="1"/></svg>',
  rates: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM12 14l3-3M9 3h6"/></svg>',
  cell: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="4" width="20" height="16" rx="3"/><circle cx="8" cy="10" r="3"/><ellipse cx="16" cy="15" rx="3" ry="1.5"/></svg>',
  division: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><circle cx="7" cy="12" r="5"/><circle cx="17" cy="12" r="5"/></svg>',
  genetics: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 2c0 6 10 8 10 14s-10 0-10 6M17 2c0 6-10 8-10 14M8 6h8M8 18h8"/></svg>',
  grapher: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3v18h18"/><path d="M5 18c4-14 8-14 14 0"/></svg>',
  trig: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 12l6-6M18 6v6"/></svg>',
  probability: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="11" height="11" rx="2"/><rect x="10" y="10" width="11" height="11" rx="2"/><circle cx="6" cy="6" r="1"/><circle cx="15" cy="15" r="1"/></svg>',
  stats: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 21h18M6 21V12M11 21V6M16 21v-8M21 21v-4"/></svg>',
  pythagoras: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 20h12V8z"/><path d="M14 20v-2h2"/></svg>',
  vectors: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 20l8-8M12 12l8-4M4 20l16-12"/></svg>',
  calculus: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 20c6 0 10-6 18-16"/><path d="M8 20v-3M12 20v-6M16 20v-10"/></svg>',
  venn: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="12" r="6"/><circle cx="15" cy="12" r="6"/></svg>',
  gates: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 6h6a6 6 0 0 1 0 12H4zM16 12h5M1 9h3M1 15h3"/></svg>',
  binary: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 5v6M9 5h3v6H9zM15 13h3v6h-3zM20 13v6M5 13h3v6H5z"/></svg>',
  algorithm: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7 17V9h6v-2l3 3-3 3v-2H9v6"/></svg>',
  projectile: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 20c4-16 12-16 18 0"/><circle cx="12" cy="8" r="2"/></svg>',
  orbits: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"/><ellipse cx="12" cy="12" rx="10" ry="5"/><circle cx="21" cy="10" r="1.5"/></svg>',
  magnet: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 3v9a6 6 0 0 0 12 0V3h-4v9a2 2 0 0 1-4 0V3z"/></svg>',
  market: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3v18h18M5 5l14 14M5 19L19 5"/></svg>',
  contours: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 12c0-5 4-8 9-8s9 3 9 8-4 8-9 8-9-3-9-8z"/><path d="M7 12c0-3 2-5 5-5s5 2 5 5-2 5-5 5-5-2-5-5z"/><circle cx="12" cy="12" r="1.5"/></svg>',
  electronics: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><rect x="6" y="6" width="12" height="12" rx="1"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/></svg>',
  opticsbench: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 20L10 4l7 16z"/><path d="M1 13l5.5-1M13.5 12L22 9M13.5 12l8.5 1M13.5 12l8.5 5"/></svg>',
  chemlab: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 3h15M6 3v16a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V3M6 8h3M6 12h4M6 16h3"/><circle cx="13" cy="16" r="1"/><circle cx="15" cy="12" r="1"/></svg>',
  biolab: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 21h14M8 21v-3h7M11 18v-2M8 14h8"/><path d="M9 3l3-1 4 9-3 1z"/><path d="M15 12a5 5 0 0 1 1 6"/></svg>',
  phet: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3M7 15h10"/></svg>',
};
