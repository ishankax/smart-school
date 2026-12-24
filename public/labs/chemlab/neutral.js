// Experiment 2, neutralisation: 10.0 cm3 of 0.100 mol/dm3 HCl with universal indicator; add 0.100 mol/dm3 NaOH and watch
// the colour, the pH (with a live pH-volume graph) and the small temperature rise.
import { svg, goal, nums, axes, fmt } from '../index.js';
import { COLOURS, tint, titrationPH, neutralHeat } from './logic.js';
import { beaker, label } from './apparatus.js';
const VA = 10, CA = 0.1, CB = 0.1, MAX = 200; // volumes in 0.1 cm3 steps; at most 20.0 cm3 of NaOH
export default function neutral(box, { t, k }) {
  let n = 0, met = false, pts = [[0, titrationPH({ ca: CA, va: VA, cb: CB, vb: 0 })]];
  box.innerHTML = `<div class="lab-svg" id="pic"></div>
    <div class="lab-row"><button class="btn small" id="a10">${k('neut.add1')}</button><button class="btn small ghost" id="a1">${k('neut.add01')}</button>
      <button class="btn small ghost" id="again">${k('again')}</button></div>
    <div class="lab-nums" id="nums" aria-live="polite"></div><p class="lab-goal" id="goal"></p>`;
  const pic = svg('svg', { viewBox: '0 0 400 214', role: 'img', 'aria-label': `${k('neut.name')}: ${k('app.beaker')}, ${k('app.thermometer')}` });
  const bk = beaker(20, 70, 100, 104), col = svg('rect', { x: 101, width: 4, fill: '#dc2626' }), temp = label(103, 32, '', 11);
  // Dropper of sodium hydroxide over the beaker, and a thermometer standing in it.
  pic.append(bk.g, svg('path', { d: 'M50 22 h14 v28 l-4 10 h-6 l-4 -10 Z', fill: '#dbeafe', stroke: 'currentColor', 'stroke-width': 1.5 }),
    label(57, 14, 'NaOH', 10), label(70, 196, `${k('app.beaker')}: HCl`, 10),
    svg('rect', { x: 99, y: 40, width: 8, height: 122, rx: 4, fill: 'var(--card)', stroke: 'currentColor', 'stroke-width': 1.2 }),
    svg('circle', { cx: 103, cy: 164, r: 6, fill: '#dc2626' }), col, temp);
  // pH against volume of NaOH added.
  const W = 200, H = 150, gx = 180, gy = 16, A = axes(W, H, [0, 20], [0, 14], 2), line = svg('path', { fill: 'none', stroke: 'var(--primary)', 'stroke-width': 2 });
  const dots = svg('g'), graph = svg('g', { transform: `translate(${gx} ${gy})` });
  graph.append(A.g, line, dots);
  [0, 10, 20].forEach((v) => graph.append(label(A.X(v), H + 13, String(v), 10)));
  [0, 7, 14].forEach((v) => graph.append(label(-4, A.Y(v) + 4, String(v), 10, 'end')));
  graph.append(label(8, 10, 'pH', 11, 'start'), label(W / 2, H + 28, k('neut.axis'), 10));
  pic.append(graph);
  box.querySelector('#pic').append(pic);
  const draw = () => {
    const vb = n / 10, pH = titrationPH({ ca: CA, va: VA, cb: CB, vb }), c = tint('universal', pH);
    const rise = neutralHeat(Math.min(CA * VA, CB * vb) / 1000, VA + vb), tC = 28 + rise;
    bk.set((VA + vb) / 40, COLOURS[c]);
    const top = 150 - (tC - 26) * 40; // thermometer: a magnified 26 to 29.5 C scale
    col.setAttribute('y', top); col.setAttribute('height', 162 - top);
    temp.textContent = `${fmt(tC, 2)} °C`;
    line.setAttribute('d', pts.map(([v, p], i) => `${i ? 'L' : 'M'}${A.X(v).toFixed(1)} ${A.Y(p).toFixed(1)}`).join(''));
    dots.replaceChildren(...pts.map(([v, p]) => svg('circle', { cx: A.X(v), cy: A.Y(p), r: 2.5, fill: COLOURS[tint('universal', p)], stroke: 'currentColor', 'stroke-width': 0.6 })));
    if (c === 'green') met = true;
    nums(box, [[k('neut.added'), `${vb.toFixed(1)} cm³`], ['pH', fmt(pH, 2)], [k('colour'), k(`c.${c}`)], [k('neut.rise'), `${fmt(rise, 2)} °C`]]);
    goal(box, t, 'chemlab.neut', met);
    box.querySelector('#a10').disabled = n + 10 > MAX;
    box.querySelector('#a1').disabled = n >= MAX;
  };
  const add = (d) => { n = Math.min(MAX, n + d); pts.push([n / 10, titrationPH({ ca: CA, va: VA, cb: CB, vb: n / 10 })]); draw(); };
  box.querySelector('#a10').onclick = () => add(10);
  box.querySelector('#a1').onclick = () => add(1);
  box.querySelector('#again').onclick = () => { n = 0; pts = [pts[0]]; draw(); };
  draw();
}
