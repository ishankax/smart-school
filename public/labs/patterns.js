// Patterns: a row of shapes and colours repeats; tap what comes next. Number patterns from Grade 3 up.
import { svg, goal } from './index.js';
import { patternNext } from './logic.js';

const SHAPES = [['circle', '#ef4444'], ['square', '#3b82f6'], ['triangle', '#22c55e'], ['circle', '#f59e0b'], ['square', '#a855f7']];

const shape = ([kind, fill], size = 34) => {
  const s = svg('svg', { viewBox: '0 0 40 40', width: size, height: size, 'aria-hidden': 'true' });
  s.append(kind === 'circle' ? svg('circle', { cx: 20, cy: 20, r: 16, fill })
    : kind === 'square' ? svg('rect', { x: 5, y: 5, width: 30, height: 30, fill })
      : svg('path', { d: 'M20 4 L36 35 L4 35 Z', fill }));
  return s.outerHTML;
};

export default function patterns(el, { t }) {
  let unit = [], shown = 0, isNum = false, score = 0;
  el.innerHTML = `<div class="lab-row"><button class="btn small on" data-m="0">${t('lab.patterns.shapes')}</button>
      <button class="btn small ghost" data-m="1">${t('lab.patterns.numbers')}</button></div>
    <div class="lab-row" id="row" style="min-height:44px;align-items:center"></div>
    <p class="small soft">${t('lab.patterns.what')}</p><div class="lab-row" id="opts"></div>
    <p class="lab-say" id="say" aria-live="polite"></p><p class="lab-goal" id="goal"></p>`;
  const q = (s) => el.querySelector(s);
  const fresh = () => {
    q('#say').textContent = '';
    if (isNum) {
      const start = 1 + Math.floor(Math.random() * 20), step = [2, 3, 5, 10, 4][Math.floor(Math.random() * 5)];
      const seq = Array.from({ length: 5 }, (_, i) => start + i * step), next = start + 5 * step;
      q('#row').innerHTML = seq.map((v) => `<b class="lab-big" style="margin:0 6px">${v}</b>`).join('') + '<b class="lab-big">?</b>';
      const opts = [...new Set([next, next + 1, next - 1, next + step])].sort(() => Math.random() - 0.5);
      q('#opts').innerHTML = opts.map((v) => `<button class="btn ghost" data-v="${v}">${v}</button>`).join('');
      q('#opts').querySelectorAll('button').forEach((b) => (b.onclick = () => answer(Number(b.dataset.v) === next)));
      return;
    }
    const len = 2 + Math.floor(Math.random() * 2);
    unit = [...SHAPES].sort(() => Math.random() - 0.5).slice(0, len);
    shown = unit.length * 2 + Math.floor(Math.random() * unit.length);
    q('#row').innerHTML = Array.from({ length: shown }, (_, i) => shape(unit[i % unit.length])).join('') + '<b class="lab-big">?</b>';
    q('#opts').innerHTML = unit.map((u, i) => `<button class="btn ghost" data-i="${i}" aria-label="${u[0]}">${shape(u)}</button>`).join('');
    q('#opts').querySelectorAll('button').forEach((b) => (b.onclick = () => answer(unit[Number(b.dataset.i)] === patternNext(unit, shown))));
  };
  const answer = (ok) => {
    q('#say').textContent = ok ? t('lab.patterns.yes') : t('lab.patterns.no');
    if (ok) { score++; setTimeout(fresh, 900); }
    goal(el, t, 'patterns', score >= 5);
  };
  el.querySelectorAll('[data-m]').forEach((b) => (b.onclick = () => {
    isNum = b.dataset.m === '1';
    el.querySelectorAll('[data-m]').forEach((x) => { x.classList.toggle('on', x === b); x.classList.toggle('ghost', x !== b); });
    fresh();
  }));
  goal(el, t, 'patterns', false);
  fresh();
}
