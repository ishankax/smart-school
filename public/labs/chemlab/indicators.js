// Experiment 1, indicators and pH: a substance from the test-tube rack plus an indicator; colour, pH scale, acid or base.
import { svg, goal, nums } from '../index.js';
import { SUBSTANCES, INDICATORS, COLOURS, tint, kindOf } from './logic.js';
import { tube, label } from './apparatus.js';
export default function indicators(box, { t, k }) {
  let s = 1, indic = 'litmus', hib = false;
  const sorted = {}; // substance -> 'acid' | 'base', from litmus tests
  box.innerHTML = `<div class="lab-svg" id="pic"></div>
    <p class="small">${k('ind.pick')}</p>
    <div class="lab-row" role="group" aria-label="${k('app.rack')}">${SUBSTANCES.map(([n], i) =>
      `<button class="btn small ghost" data-s="${i}" aria-pressed="false">${k(`sub.${n}`)}</button>`).join('')}</div>
    <div class="lab-row" role="group" aria-label="${k('colour')}">${INDICATORS.map((n) =>
      `<button class="btn small ghost" data-i="${n}" aria-pressed="false">${k(`indic.${n}`)}</button>`).join('')}</div>
    <div class="lab-nums" id="nums" aria-live="polite"></div>
    <div class="chem-lists"><div id="acids"></div><div id="bases"></div></div>
    <p class="lab-goal" id="goal"></p>`;
  const pic = svg('svg', { viewBox: '0 0 400 200', role: 'img', 'aria-label': `${k('ind.name')}: ${k('app.rack')}, ${k('app.tube')}` });
  // Wooden rack with the chosen test tube standing in it.
  const tt = tube(44, 24, 34, 140, 0.55);
  pic.append(svg('rect', { x: 18, y: 70, width: 86, height: 10, rx: 2, fill: '#b45309' }), svg('rect', { x: 18, y: 150, width: 86, height: 10, rx: 2, fill: '#b45309' }),
    svg('rect', { x: 20, y: 70, width: 6, height: 110, fill: '#92400e' }), svg('rect', { x: 96, y: 70, width: 6, height: 110, fill: '#92400e' }), tt.g,
    label(61, 196, k('app.tube'), 10));
  // pH scale (universal indicator colours), a marker for the substance, and the chosen indicator's own colour chart.
  const X = (pH) => 130 + pH * 17, mark = svg('path', { fill: 'currentColor' }), chart = svg('g'), chartName = label(130, 150, '', 10, 'start');
  pic.append(label(130, 46, k('phscale'), 11, 'start'), mark, chart, chartName);
  for (let p = 0; p <= 14; p++) {
    pic.append(svg('rect', { x: X(p), y: 60, width: 17, height: 24, fill: COLOURS[tint('universal', p + 0.5)] }), label(X(p) + 8.5, 98, String(p), 10));
  }
  box.querySelector('#pic').append(pic);
  const draw = () => {
    const [name, pH] = SUBSTANCES[s], c = tint(indic, pH), kind = kindOf(pH);
    tt.set(0.55, COLOURS[c]);
    mark.setAttribute('d', `M${X(pH)} 58 l-7 -10 h14 z`);
    chart.replaceChildren(...Array.from({ length: 15 }, (_, p) => svg('rect', { x: X(p), y: 156, width: 17, height: 16, fill: COLOURS[tint(indic, p + 0.5)], stroke: 'var(--line)', 'stroke-width': 0.5 })));
    chartName.textContent = k(`indic.${indic}`);
    if (indic === 'litmus' && (c === 'red' || c === 'blue')) sorted[name] = c === 'red' ? 'acid' : 'base';
    if (indic === 'hibiscus' && c === 'green') hib = true;
    box.querySelectorAll('[data-s]').forEach((b) => { const on = Number(b.dataset.s) === s; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    box.querySelectorAll('[data-i]').forEach((b) => { const on = b.dataset.i === indic; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    nums(box, [[k(`sub.${name}`), ''], ['pH', pH], [k('colour'), k(`c.${c}`)], [k('kind'), k(kind)]]);
    const list = (w) => Object.keys(sorted).filter((n) => sorted[n] === w).map((n) => k(`sub.${n}`)).join(', ');
    box.querySelector('#acids').innerHTML = `<b>${k('acids')}</b><br>${list('acid')}`;
    box.querySelector('#bases').innerHTML = `<b>${k('bases')}</b><br>${list('base')}`;
    goal(box, t, 'chemlab.ind', Object.keys(sorted).length >= 5 && hib);
  };
  box.querySelectorAll('[data-s]').forEach((b) => (b.onclick = () => { s = Number(b.dataset.s); draw(); }));
  box.querySelectorAll('[data-i]').forEach((b) => (b.onclick = () => { indic = b.dataset.i; draw(); }));
  draw();
}
