// Experiment 5, gases and reactions: a race of four metals in dilute hydrochloric acid (order of reactivity), then make
// each gas and try the four gas tests (burning splint, glowing splint, limewater, damp red litmus).
import { svg, goal, nums, calm } from '../index.js';
import { REACTIVITY, GASES, TESTS, observe, testResult } from './logic.js';
import { tube, label } from './apparatus.js';
const SHOWN = ['zinc', 'copper', 'magnesium', 'iron']; // tubes and buttons not in reactivity order
const METAL = { magnesium: '#cbd5e1', zinc: '#94a3b8', iron: '#57534e', copper: '#b45309' };
const SOLID = { hydrogen: '#94a3b8', oxygen: '#1c1917', carbondioxide: '#f5f5f4', ammonia: '#fafafa' }; // zinc, MnO2, marble, NH4Cl
export default function gases(box, { t, k }) {
  let dropped = false, pick = [], raceOk = false, raceMsg = '', gas = null, test = null;
  const matched = new Set();
  box.innerHTML = `<h3 class="small">${k('gas.race')}</h3><div class="lab-svg" id="race"></div>
    <div class="lab-row"><button class="btn small accent" id="dropm">${k('gas.drop')}</button></div>
    <p class="small">${k('gas.order')}</p>
    <div class="lab-row" role="group" aria-label="${k('gas.order')}">${SHOWN.map((m) => `<button class="btn small ghost" data-o="${m}">${k(`metal.${m}`)}</button>`).join('')}
      <button class="btn small ghost" id="clr">${k('again')}</button></div>
    <p class="lab-say" id="order" aria-live="polite"></p>
    <h3 class="small">${k('gas.make')}</h3>
    <div class="lab-row" role="group" aria-label="${k('gas.make')}">${GASES.map((g) => `<button class="btn small ghost" data-g="${g.gas}" aria-pressed="false">${k(`gasname.${g.gas}`)}</button>`).join('')}</div>
    <p id="makes"></p>
    <div class="lab-row" role="group" aria-label="${k('gas.test')}"><b>${k('gas.test')}</b>${TESTS.map((x) => `<button class="btn small ghost" data-t="${x}" aria-pressed="false">${k(`test.${x}`)}</button>`).join('')}</div>
    <div class="lab-svg" id="pic"></div><p class="lab-say" id="obs" aria-live="polite"></p>
    <div class="lab-nums" id="nums" aria-live="polite"></div><p class="lab-goal" id="goal"></p>`;
  // The race: four test tubes of dilute HCl, a piece of metal in each, bubbles drawn by the rate of reaction.
  const race = svg('svg', { viewBox: '0 0 360 160', role: 'img', 'aria-label': k('gas.race') }), bubbles = svg('g');
  SHOWN.forEach((m, i) => {
    const x = 34 + i * 84, tt = tube(x, 14, 34, 116, 0.7);
    tt.set(0.7, '#e0f2fe');
    race.append(tt.g, svg('rect', { x: x + 9, y: 116, width: 16, height: 8, rx: 2, fill: METAL[m], stroke: 'currentColor', 'stroke-width': 0.6 }), label(x + 17, 152, k(`metal.${m}`), 10));
  });
  race.append(bubbles);
  box.querySelector('#race').append(race);
  // The gas test: the gas in a test tube and the chosen test at its mouth.
  const pic = svg('svg', { viewBox: '0 0 360 200', role: 'img', 'aria-label': k('gas.test') }), gt = tube(60, 50, 36, 130, 0.25), bits = svg('g'), test$ = svg('g');
  gt.set(0.25, '#e0f2fe');
  pic.append(gt.g, bits, test$, label(78, 196, k('app.tube'), 10));
  box.querySelector('#pic').append(pic);
  const flameAt = (x, y, s = 1) => svg('path', { d: `M${x} ${y - 16 * s} C${x + 8 * s} ${y - 6 * s} ${x + 6 * s} ${y + 2 * s} ${x} ${y + 3 * s} C${x - 6 * s} ${y + 2 * s} ${x - 8 * s} ${y - 6 * s} ${x} ${y - 16 * s} Z`, fill: '#f59e0b' });
  const drawTest = (o) => {
    test$.replaceChildren();
    if (!test) return;
    if (test === 'burning' || test === 'glowing') {
      test$.append(svg('line', { x1: 80, y1: 46, x2: 200, y2: 6, stroke: '#a16207', 'stroke-width': 4, 'stroke-linecap': 'round' }));
      if (o === 'pop') test$.append(flameAt(80, 46, 1.2), label(130, 70, 'POP!', 18), svg('path', { d: 'M62 30 l-10 -8 M60 46 h-14 M64 60 l-10 8', stroke: '#f59e0b', 'stroke-width': 3 }));
      else if (o === 'relight' || o === 'brighter') test$.append(flameAt(80, 46, o === 'brighter' ? 1.8 : 1.3));
      else if (o === 'out') test$.append(svg('path', { d: 'M80 40 q-6 -10 2 -18 q6 -8 -2 -16', fill: 'none', stroke: '#9ca3af', 'stroke-width': 2 }));
      else test$.append(svg('circle', { cx: 80, cy: 46, r: 3.5, fill: '#f97316' }));
    } else if (test === 'limewater') {
      const lw = tube(232, 80, 36, 100, 0.6), milky = o === 'milky';
      lw.set(0.6, milky ? '#d6d3d1' : '#ecfeff');
      test$.append(lw.g, svg('path', { d: 'M78 54 V26 H250 V160', fill: 'none', stroke: 'currentColor', 'stroke-width': 3 }), label(250, 196, k('test.limewater'), 10), label(164, 20, k('app.delivery'), 10));
      if (milky) for (let i = 0; i < 14; i++) test$.append(svg('circle', { cx: 238 + ((i * 7) % 24), cy: 128 + ((i * 11) % 44), r: 2.2, fill: '#fff' }));
    } else {
      test$.append(svg('rect', { x: 72, y: 12, width: 12, height: 40, rx: 2, fill: o === 'blue' ? '#2563eb' : '#dc2626', stroke: 'currentColor', 'stroke-width': 0.8 }),
        label(96, 30, k('test.litmus'), 10, 'start'));
    }
  };
  const draw = () => {
    bubbles.replaceChildren();
    if (dropped) SHOWN.forEach((m, i) => {
      const n = REACTIVITY.find(([x]) => x === m)[2], x = 34 + i * 84;
      for (let j = 0; j < n; j++) bubbles.append(svg('circle', { cx: x + 7 + ((j * 13) % 21), cy: 110 - ((j * 29) % 64), r: 2 + (j % 3), fill: 'none', stroke: '#0284c7', 'stroke-width': 1.2, class: calm() ? 'chem-bub' : 'chem-bub rise' }));
    });
    box.querySelectorAll('[data-o]').forEach((b) => (b.disabled = !dropped || pick.includes(b.dataset.o)));
    box.querySelector('#order').textContent = pick.length ? `${k('gas.yours')}: ${pick.map((m) => k(`metal.${m}`)).join(' > ')} ${raceMsg}` : raceMsg;
    bits.replaceChildren(...(gas ? Array.from({ length: 5 }, (_, i) => svg('rect', { x: 66 + i * 5, y: 164 - (i % 2) * 5, width: 6, height: 5, fill: SOLID[gas], stroke: 'currentColor', 'stroke-width': 0.5 })) : []));
    box.querySelector('#makes').textContent = gas ? k(`make.${gas}`) : k('gas.pick');
    box.querySelectorAll('[data-g]').forEach((b) => { const on = b.dataset.g === gas; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    box.querySelectorAll('[data-t]').forEach((b) => { const on = b.dataset.t === test; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); b.disabled = !gas; });
    const o = gas && test ? observe(gas, test) : null;
    drawTest(o);
    if (o && testResult(gas, test) === 'positive') matched.add(gas);
    box.querySelector('#obs').textContent = o ? `${testResult(gas, test) === 'positive' ? '✓ ' : ''}${k(`obs.${o}`)}` : '';
    nums(box, [...(dropped ? [[k('gas.rate'), SHOWN.map((m) => `${k(`metal.${m}`)} ${k(`rate.${REACTIVITY.find(([x]) => x === m)[1]}`)}`).join(', ')]] : []),
      [k('gas.matched'), `${matched.size} / ${GASES.length}`]]);
    goal(box, t, 'chemlab.gas', raceOk && matched.size === GASES.length);
  };
  box.querySelector('#dropm').onclick = () => { dropped = true; draw(); };
  box.querySelectorAll('[data-o]').forEach((b) => (b.onclick = () => {
    pick.push(b.dataset.o);
    if (pick.length === SHOWN.length) {
      const ok = pick.every((m, i) => m === REACTIVITY[i][0]);
      raceOk = raceOk || ok;
      raceMsg = ok ? `✓ ${k('gas.ok')}` : k('gas.notyet');
    } else raceMsg = '';
    draw();
  }));
  box.querySelector('#clr').onclick = () => { pick = []; raceMsg = ''; draw(); };
  box.querySelectorAll('[data-g]').forEach((b) => (b.onclick = () => { gas = b.dataset.g; test = null; draw(); }));
  box.querySelectorAll('[data-t]').forEach((b) => (b.onclick = () => { test = b.dataset.t; draw(); }));
  draw();
}
