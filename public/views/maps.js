// Maps: #/maps/lka (Sri Lanka districts and provinces, with a "find it" game) and #/maps/globe (drag to turn).
// Data: public/explore/geo/*.json built by scripts/geo-build.py from Natural Earth and geoBoundaries (OSM, ODbL).
import { t, lang } from '../i18n.js';
import { html, raw, icon, speak, toast } from '../ui.js';
import { globePath, globeLine, ortho, flatFit, flatPath, flatPoint, flatLine } from '../explore/geo.js';

const PROV_COLOURS = { W: '#f7c59f', C: '#a8dadc', S: '#ffd6a5', N: '#cdb4db', E: '#bde0fe', NW: '#caffbf', NC: '#fdffb6', U: '#ffadad', SG: '#b9fbc0' };
const CONTINENTS = {
  Asia: ['#f4a261', [90, 30]], Africa: ['#e9c46a', [20, 5]], Europe: ['#8ecae6', [15, 50]],
  'North America': ['#90be6d', [-100, 45]], 'South America': ['#43aa8b', [-60, -15]],
  Oceania: ['#f28482', [135, -25]], Antarctica: ['#dee2e6', [0, -80]],
};
const LKA_CENTRE = [80.7, 7.8];
const ZONE_COLOURS = { 'Wet zone': '#4ade80', 'Intermediate zone': '#bef264', 'Dry zone': '#fcd34d', 'Semi-arid zone': '#fb923c' };
const cache = {};
const load = (name) => (cache[name] ??= fetch(`/explore/geo/${name}.json`).then((r) => r.json()));

// Layers per map, in groups, with the first grade whose syllabus uses them; a student sees the layers up to their grade.
const LKA_GROUPS = {
  basics: { districts: 1, provinces: 1, towns: 3 },
  physical: { peaks: 4, rivers: 4, highlands: 6, waterfalls: 6, coast: 6, lagoons: 6 },
  water: { tanks: 5, monsoons: 6, climate: 6, isohyets: 9 },
  nature: { parks: 4, heritage: 4 },
  economy: { rail: 3, expressways: 3, airports: 6, ports: 6, minerals: 6, power: 10, ftz: 10 },
  history: { sacred: 3, capitals: 6, moves: 6, ratas: 6, prehistoric: 6, oldports: 6, forts: 6 },
};
const WORLD_GROUPS = {
  basics: { countries: 1, seas: 3, lines: 6, saarc: 6 },
  physical: { ranges: 6, wrivers: 6, lakes: 6, deserts: 6, straits: 6, plates: 9 },
  history: { ancient: 6, voyages: 9 },
};
const allowed = (groups, grade) => Object.entries(groups)
  .map(([g, ks]) => [g, Object.keys(ks).filter((k) => !grade || ks[k] <= grade)]).filter(([, ks]) => ks.length);
const picker = (groups, level) => html`<label class="small soft" for="lvl" style="display:block">${t('maps.level')}</label>
  <select id="lvl" style="width:auto;max-width:100%">${groups.map(([g, ks]) => raw(html`<optgroup label="${t(`maps.group.${g}`)}">${ks.map((k) => raw(html`<option
    value="${k}" ${k === level ? 'selected' : ''}>${t(`maps.${k}`)}</option>`))}</optgroup>`))}</select>`;
const ARROW = '<defs><marker id="ah" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,0L10,5L0,10z"></path></marker></defs>';

/** Print the map alone, as a blank outline worksheet (no colours, no names). */
function printBlank() {
  document.body.classList.add('print-map');
  const done = () => { document.body.classList.remove('print-map'); window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done);
  window.print();
}

export default async function mapsView({ main, args, state }) {
  const tab = args[0] === 'globe' ? 'globe' : 'lka';
  const grade = state?.me?.user?.grade || 0;
  main.innerHTML = html`
    <div class="sec"><h1 style="margin:0">${t('maps.title')}</h1></div>
    <div class="seg" role="tablist" style="margin-bottom:12px">${['lka', 'globe'].map((k) => raw(html`<a role="tab" href="#/maps/${k}"
      aria-selected="${k === tab}" class="${k === tab ? 'on' : ''}">${t(`maps.tab.${k}`)}</a>`))}</div>
    <div id="stage"><p class="soft">${t('act.loading')}</p></div>
    <p class="small soft" style="margin-top:16px">${t('maps.credit')}</p>`;
  const stage = main.querySelector('#stage');
  if (tab === 'globe') {
    const [w, more] = await Promise.all([load('world'), load('world-layers')]);
    return globe(stage, w, more, allowed(WORLD_GROUPS, grade));
  }
  const [lka, more, climate] = await Promise.all([load('lka'), load('lka-layers'), load('lka-climate').catch(() => ({}))]);
  const data = { ...lka, ...more, ...climate };
  // Offer only layers that have data (the climate file may be missing).
  return sriLanka(stage, data, allowed(LKA_GROUPS, grade).map(([g, ks]) => [g, ks.filter((k) => data[k]?.length)]).filter(([, ks]) => ks.length));
}

const nameOf = (x) => x[lang] || x.en;

const kindOf = (x) => (x.l ? 'line' : x.at ? 'point' : 'area');
const factOf = (x) => [
  x.km != null && t('maps.km', { n: x.km }), x.ele != null && t('maps.metres', { n: x.ele }),
  x.km2 != null && t('maps.area', { n: x.km2 }), x.what && t(`maps.mineral.${x.what.replace(/[^a-z]+/g, '-').replace(/-$/, '')}`),
].filter(Boolean).join(' · ');

function sriLanka(box, data, levels) {
  const W = 300, H = 500;
  const fit = flatFit(data.districts.map((d) => d.p), W, H);
  const prov = Object.fromEntries(data.provinces.map((p) => [p.k, p]));
  let level = 'districts', game = null, picked = null;

  const shape = (x, i) => {
    const cls = picked === i ? 'picked' : '';
    const label = nameOf(x);
    if (kindOf(x) === 'point') {
      const [cx, cy] = flatPoint(x.at, fit);
      return html`<g data-i="${i}" tabindex="0" role="button" aria-label="${label}" class="pt ${cls}"><circle cx="${cx}" cy="${cy}" r="12" class="hit"></circle>
        <circle cx="${cx}" cy="${cy}" r="4.5"></circle></g>`;
    }
    if (kindOf(x) === 'line') {
      const d = flatLine(x.l, fit);
      const seen = x.arrow ? x.l.map((l) => html`<path d="${flatLine([l], fit)}" marker-end="url(#ah)"></path>`).join('') : html`<path d="${d}"></path>`;
      return html`<g data-i="${i}" tabindex="0" role="button" aria-label="${label}" class="ln ${cls}"><path d="${d}" class="hit"></path>${raw(seen)}</g>`;
    }
    return html`<path d="${flatPath(x.p, fit)}" data-i="${i}" tabindex="0" role="button" aria-label="${label}"
      fill="${PROV_COLOURS[x.prov || x.k] || ZONE_COLOURS[x.en] || '#7fb3d5'}" class="${cls}"></path>`;
  };

  const draw = () => {
    const list = data[level];
    const base = level !== 'districts' && level !== 'provinces';
    box.innerHTML = html`
      <div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:10px;align-items:flex-end">
        <div>${raw(picker(levels, level))}</div>
        <button type="button" class="btn small ${game ? '' : 'ghost'}" id="game">${icon.star}${t(game ? 'maps.stop' : 'maps.find')}</button>
        <button type="button" class="btn small ghost" id="print">${t('maps.print')}</button>
      </div>
      <div id="info" class="card" aria-live="polite" style="min-height:64px">${raw(infoHtml())}</div>
      <svg class="map lka ${base ? 'layered' : ''}" viewBox="0 0 ${W} ${H}" role="group" aria-label="${t('maps.tab.lka')}">${raw(ARROW)}
        ${base ? raw(data.districts.map((d) => html`<path d="${flatPath(d.p, fit)}" class="base"></path>`).join('')) : ''}
        ${list.map((x, i) => raw(shape(x, i)))}
        ${level === 'districts' ? raw(data.provinces.map((p) => html`<path d="${flatPath(p.p, fit)}" class="edge"></path>`).join('')) : ''}
      </svg>`;
    box.querySelector('#lvl').onchange = (e) => { level = e.target.value; picked = null; if (game) newRound(); draw(); };
    box.querySelector('#print').onclick = printBlank;
    box.querySelector('#game').onclick = () => { game = game ? null : { right: 0, tries: 0 }; picked = null; if (game) newRound(); draw(); };
    const svg = box.querySelector('svg.map');
    const choose = (el) => { if (el?.dataset.i != null) tap(Number(el.dataset.i)); };
    svg.onclick = (e) => choose(e.target.closest('[data-i]'));
    svg.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(e.target.closest('[data-i]')); } };
    box.querySelector('#say')?.addEventListener('click', () => speak(box.querySelector('#say').dataset.text, lang));
  };

  function infoHtml() {
    const list = data[level];
    if (game) {
      const target = list[game.target];
      return html`<div class="row" style="justify-content:space-between"><b style="font-size:20px">${t('maps.findThis', { name: nameOf(target) })}</b>
        <button type="button" class="icon-btn" id="say" data-text="${t('maps.findThis', { name: nameOf(target) })}" aria-label="${t('student.readAloud')}">${icon.speak}</button></div>
        <span class="small soft">${t('maps.score', { a: game.right, b: game.tries })}</span>`;
    }
    if (picked == null) return html`<span class="soft">${t('maps.tapHint')}</span><p class="small soft" style="margin:6px 0 0">${t(`maps.note.${level}`)}</p>`;
    const x = list[picked];
    const others = ['si', 'en', 'ta'].filter((l) => l !== lang && x[l] && x[l] !== nameOf(x)).map((l) => x[l]).join(' · ');
    const fact = factOf(x);
    return html`<div class="row" style="justify-content:space-between"><b style="font-size:20px">${nameOf(x)}</b>
      <button type="button" class="icon-btn" id="say" data-text="${nameOf(x)}" aria-label="${t('student.readAloud')}">${icon.speak}</button></div>
      <span class="small soft">${others}</span>
      ${fact ? raw(html`<p style="margin:6px 0 0">${fact}</p>`) : ''}
      ${x.prov ? raw(html`<p style="margin:6px 0 0">${t('maps.inProvince', { name: nameOf(prov[x.prov]) })}</p>`) : ''}`;
  }

  function newRound() {
    const n = data[level].length;
    let next;
    do next = Math.floor(Math.random() * n); while (n > 1 && next === game.target);
    game.target = next;
  }

  function tap(i) {
    if (!game) { picked = i; draw(); return; }
    const list = data[level];
    game.tries++;
    if (i === game.target) { game.right++; toast(t('maps.right')); newRound(); picked = null; }
    else { toast(t('maps.wrong', { name: nameOf(list[i]) })); picked = i; }
    draw();
  }

  draw();
}

function globe(box, countries, more, levels) {
  const R = 100;
  let centre = [...LKA_CENTRE], picked = null, frame = 0, layer = 'countries';
  box.innerHTML = html`
    <div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:10px;align-items:flex-end">
      <div>${raw(picker(levels, layer))}</div>
      <button type="button" class="btn small ghost" id="print">${t('maps.print')}</button>
    </div>
    <div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:10px">
      <button type="button" class="btn small" data-go="lka">${icon.globe}${t('maps.srilanka')}</button>
      ${Object.entries(CONTINENTS).map(([k, [c]]) => raw(html`<button type="button" class="chip" data-go="${k}" style="min-height:44px;border:0;cursor:pointer">
        <span class="dot" style="background:${c}"></span>${t(`maps.continent.${k}`)}</button>`))}
    </div>
    <div id="info" class="card" aria-live="polite" style="min-height:64px"><span class="soft">${t('maps.dragHint')}</span></div>
    <svg class="map globe" viewBox="-110 -110 220 220" tabindex="0" role="img" aria-label="${t('maps.tab.globe')}">${raw(ARROW)}
      <circle r="${R}" class="ocean"></circle>
      ${countries.map((c, i) => raw(html`<path data-i="${i}" fill="${(CONTINENTS[c.c] || ['#ced4da'])[0]}"></path>`))}
      <g class="over"></g>
      <circle r="${R}" class="rim"></circle>
    </svg>`;
  const svg = box.querySelector('svg.map');
  const paths = [...svg.querySelectorAll('path[data-i]')];
  const over = svg.querySelector('g.over');
  const items = () => (layer === 'countries' ? [] : layer === 'saarc' ? countries.filter((c) => more.saarc.includes(c.iso))
    : more[layer === 'wrivers' ? 'rivers' : layer]);
  const drawOver = () => {
    over.innerHTML = items().map((x, i) => {
      const on = i === picked ? ' picked' : '';
      if (x.l) {
        const d = globeLine(x.l, centre, R);
        return d ? html`<g data-o="${i}" class="ln${on}"><path d="${d}" class="hit"></path><path d="${d}" ${x.arrow ? raw('marker-end="url(#ah)"') : ''}></path></g>` : '';
      }
      if (x.p) { const d = globePath(x.p, centre, R); return d ? html`<path data-o="${i}" d="${d}" class="${layer === 'saarc' ? 'area' : 'lake'}${on}"></path>` : ''; }
      const q = ortho(x.at[0], x.at[1], centre);
      if (!q.visible) return '';
      const [cx, cy] = [Math.round(q.x * R * 10) / 10, Math.round(q.y * R * 10) / 10];
      return html`<g data-o="${i}" class="pt${on}"><circle cx="${cx}" cy="${cy}" r="7" class="hit"></circle><circle cx="${cx}" cy="${cy}" r="2.2"></circle>
        <text x="${cx + 3.5}" y="${cy + 1.5}">${x.n}</text></g>`;
    }).join('');
  };
  const render = () => {
    frame = 0;
    paths.forEach((p, i) => p.setAttribute('d', globePath(countries[i].p, centre, R)));
    paths.forEach((p, i) => p.classList.toggle('picked', layer === 'countries' && i === picked));
    drawOver();
  };
  const later = () => { if (!frame) frame = requestAnimationFrame(render); };
  const turnTo = (c) => { centre = [...c]; later(); };
  const info = (title, sub) => {
    box.querySelector('#info').innerHTML = html`<div class="row" style="justify-content:space-between"><b style="font-size:20px">${title}</b>
      <button type="button" class="icon-btn" id="say" aria-label="${t('student.readAloud')}">${icon.speak}</button></div>
      <span class="small soft">${sub}</span>`;
    box.querySelector('#say').onclick = () => speak(title, 'en');
  };
  const show = (i) => {
    picked = i;
    if (layer === 'countries') { const c = countries[i]; info(c.n, CONTINENTS[c.c] ? t(`maps.continent.${c.c}`) : ''); }
    else { const x = items()[i]; info(x.n, x.place || ''); if (x.at) turnTo(x.at); }
    later();
  };
  box.querySelector('#print').onclick = printBlank;
  box.querySelector('#lvl').onchange = (e) => {
    layer = e.target.value; picked = null;
    box.querySelector('#info').innerHTML = html`<span class="soft">${t('maps.dragHint')}</span><p class="small soft" style="margin:6px 0 0">${t(`maps.note.${layer}`)}</p>`;
    later();
  };
  box.querySelectorAll('[data-go]').forEach((b) => (b.onclick = () => {
    const k = b.dataset.go;
    if (k === 'lka') { turnTo(LKA_CENTRE); if (layer === 'countries') show(countries.findIndex((c) => c.iso === 'LKA')); } else turnTo(CONTINENTS[k][1]);
  }));

  // Drag to turn; a press that hardly moves is a tap on a country or a layer feature.
  let start = null, moved = false;
  svg.addEventListener('pointerdown', (e) => { start = { x: e.clientX, y: e.clientY, c: [...centre] }; moved = false; });
  svg.addEventListener('pointermove', (e) => {
    if (!start) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    if (!moved && Math.hypot(dx, dy) < 6) return;
    if (!moved) { moved = true; svg.setPointerCapture(e.pointerId); }
    const deg = 180 / Math.PI / ((svg.clientWidth / 2) * (R / 110));
    centre = [start.c[0] - dx * deg, Math.max(-80, Math.min(80, start.c[1] + dy * deg))];
    later();
  });
  const end = (e) => {
    if (start && !moved) {
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const o = el?.closest('[data-o]'), c = el?.closest('[data-i]');
      if (o) show(Number(o.dataset.o)); else if (c && layer === 'countries') show(Number(c.dataset.i));
    }
    start = null;
  };
  svg.addEventListener('pointerup', end);
  svg.addEventListener('pointercancel', () => (start = null));
  svg.addEventListener('keydown', (e) => {
    const step = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, 10], ArrowDown: [0, -10] }[e.key];
    if (!step) return;
    e.preventDefault();
    turnTo([centre[0] + step[0], Math.max(-80, Math.min(80, centre[1] + step[1]))]);
  });
  render();
}
