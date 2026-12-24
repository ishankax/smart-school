// Measure: slide an object along a cm ruler and read its length; compare lengths and weights of two objects.
import { svg } from './index.js';
import { OBJECTS } from './logic.js';

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const PX = 14, X0 = 10; // one cm on the ruler = 14 units; 20 cm fits a 300 wide picture

export default function measure(el, { t }) {
  let mode = 'measure', obj = pick(OBJECTS.filter((o) => o.cm <= 20)), offset = 2, guess = 10, pair = [], ask = 'cm';
  el.innerHTML = `
    <div class="lab-row" role="radiogroup" aria-label="${t('lab.measure.name')}">${['measure', 'compare'].map((m) =>
      `<button type="button" role="radio" class="btn ghost" data-m="${m}">${t(`lab.measure.${m}`)}</button>`).join('')}</div>
    <div class="lab-svg" id="pic"></div>
    <div id="ui"></div>
    <p class="lab-say" id="say" aria-live="polite"></p>`;
  const q = (s) => el.querySelector(s);
  const name = (o) => t(`lab.measure.${o.id}`);
  const bar = (o, x, y, cm, per) => {
    const g = svg('g');
    g.append(svg('rect', { x, y, width: cm * per, height: 26, rx: 6, fill: 'var(--accent, #f97316)', stroke: 'currentColor', 'stroke-width': 3 }));
    return g;
  };
  const ruler = (pic, cm) => {
    pic.append(svg('rect', { x: X0, y: 90, width: cm * PX, height: 46, fill: '#fde68a', stroke: 'currentColor', 'stroke-width': 3 }));
    for (let i = 0; i <= cm; i++) {
      pic.append(svg('line', { x1: X0 + i * PX, y1: 90, x2: X0 + i * PX, y2: i % 5 ? 108 : 118, stroke: 'currentColor', 'stroke-width': 2 }));
      if (i % 5 === 0) { const n = svg('text', { x: X0 + i * PX, y: 132, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 700, fill: 'currentColor' }); n.textContent = i; pic.append(n); }
    }
  };
  const render = () => {
    const pic = svg('svg', { viewBox: '0 0 300 160', role: 'img', 'aria-label': t('lab.measure.name') });
    el.querySelectorAll('[data-m]').forEach((b) => { const o = b.dataset.m === mode; b.classList.toggle('on', o); b.setAttribute('aria-checked', o); });
    q('#pic').replaceChildren(pic);
    if (mode === 'measure') {
      ruler(pic, 20);
      pic.append(bar(obj, X0 + offset * PX, 50, obj.cm, PX));
      q('#ui').innerHTML = `
        <label class="lab-row"><span class="small soft">${t('lab.measure.slide')}</span>
          <input type="range" id="off" min="0" max="3" step="1" value="${offset}" style="flex:1;min-height:44px"></label>
        <div class="lab-row"><span class="small soft">${t('lab.measure.howlong', { item: name(obj) })}</span>
          <span class="stepper"><button type="button" class="btn ghost" id="m" style="min-width:48px" aria-label="${t('lab.measure.less')}">−</button>
            <b id="g" aria-live="polite">${t('lab.measure.cm', { n: guess })}</b>
            <button type="button" class="btn ghost" id="p" style="min-width:48px" aria-label="${t('lab.measure.more')}">+</button></span></div>
        <div class="lab-row"><button class="btn accent" id="check">${t('lab.measure.check')}</button>
          <button class="btn ghost" id="next">${t('lab.measure.next')}</button></div>`;
      q('#off').oninput = (e) => { offset = Number(e.target.value); render(); q('#off').focus(); };
      q('#m').onclick = () => { guess = Math.max(1, guess - 1); q('#g').textContent = t('lab.measure.cm', { n: guess }); };
      q('#p').onclick = () => { guess = Math.min(20, guess + 1); q('#g').textContent = t('lab.measure.cm', { n: guess }); };
      q('#check').onclick = () => {
        q('#say').textContent = offset !== 0 ? t('lab.measure.start0', { item: name(obj) }) : guess === obj.cm ? t('lab.measure.right', { item: name(obj), n: obj.cm }) : t('lab.measure.wrong');
      };
      q('#next').onclick = () => { obj = pick(OBJECTS.filter((o) => o.cm <= 20 && o !== obj)); offset = 1 + Math.floor(Math.random() * 3); guess = 10; q('#say').textContent = ''; render(); };
    } else {
      pair.forEach((o, i) => {
        const y = 15 + i * 70, per = 280 / 24;
        pic.append(bar(o, X0, y + 8, o.cm, per));
        const tx = svg('text', { x: X0, y: y + 3, 'font-size': 13, 'font-weight': 700, fill: 'currentColor' });
        tx.textContent = `${name(o)}: ${t('lab.measure.cm', { n: o.cm })}, ${t('lab.measure.g', { n: o.g })}`;
        pic.append(tx);
      });
      q('#ui').innerHTML = `<p class="lab-big">${t(ask === 'cm' ? 'lab.measure.qLong' : 'lab.measure.qHeavy')}</p>
        <div class="lab-row">${pair.map((o, i) => `<button type="button" class="btn" data-a="${i}">${name(o)}</button>`).join('')}
          <button type="button" class="btn ghost" id="again">${t('lab.measure.nextPair')}</button></div>`;
      el.querySelectorAll('[data-a]').forEach((b) => (b.onclick = () => {
        const o = pair[Number(b.dataset.a)], key = ask === 'cm' ? 'cm' : 'g';
        q('#say').textContent = o[key] === Math.max(...pair.map((p) => p[key])) ? t(ask === 'cm' ? 'lab.measure.yesLong' : 'lab.measure.yesHeavy', { item: name(o) }) : t('lab.measure.wrong2');
      }));
      q('#again').onclick = newPair;
    }
  };
  const newPair = () => {
    const a = pick(OBJECTS);
    pair = [a, pick(OBJECTS.filter((o) => o !== a))];
    ask = Math.random() < 0.5 ? 'cm' : 'g';
    q('#say').textContent = '';
    render();
  };
  el.querySelectorAll('[data-m]').forEach((b) => (b.onclick = () => { mode = b.dataset.m; q('#say').textContent = ''; if (mode === 'compare') newPair(); else render(); }));
  render();
}
