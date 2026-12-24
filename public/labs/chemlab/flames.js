// Experiment 4, flame tests: dip the nichrome loop in a metal chloride solution and hold it in the Bunsen flame;
// then name unknown salts from their flame colour.
import { svg, goal, nums, calm } from '../index.js';
import { FLAMES, UNKNOWNS } from './logic.js';
import { bunsen, loop, tube, label } from './apparatus.js';
const FORMULA = { lithium: 'LiCl', sodium: 'NaCl', potassium: 'KCl', calcium: 'CaCl₂', strontium: 'SrCl₂', barium: 'BaCl₂', copper: 'CuCl₂' };
const SOLN = (m) => (m === 'copper' ? '#5eead4' : '#e0f2fe'); // copper(II) chloride solution is blue-green; the others are colourless
export default function flames(box, { t, k }) {
  let salt = null, held = false, unknown = null, last = null, fb = '';
  const found = new Set();
  box.innerHTML = `<div class="lab-svg" id="pic"></div>
    <div class="lab-row" role="group" aria-label="${k('flame.salt')}">${FLAMES.map((f) =>
      `<button class="btn small ghost" data-m="${f.metal}" aria-pressed="false">${k(`salt.${f.metal}`)}</button>`).join('')}
      <button class="btn small ghost" data-m="unknown" aria-pressed="false">${k('flame.unknown')}</button></div>
    <div class="lab-row"><button class="btn small accent" id="hold">${k('flame.hold')}</button></div>
    <div class="lab-row" id="ids" role="group" aria-label="${k('flame.itis')}" hidden><b>${k('flame.itis')}</b>${FLAMES.map((f) =>
      `<button class="btn small ghost" data-id="${f.metal}">${k(`metal.${f.metal}`)}</button>`).join('')}</div>
    <div class="lab-nums" id="nums" aria-live="polite"></div><p class="lab-say" id="fb" aria-live="polite"></p><p class="lab-goal" id="goal"></p>`;
  const pic = svg('svg', { viewBox: '0 36 360 204', role: 'img', 'aria-label': `${k('flame.name')}: ${k('app.bunsen')}, ${k('app.loop')}` });
  const bn = bunsen(110, 232), lp = loop(0, 0), sol = tube(300, 120, 26, 90, 0.6), tag = label(313, 112, '', 11);
  const wire = svg('g'); wire.append(lp.g);
  pic.append(bn.g, sol.g, tag, wire, label(110, 76, k('app.bunsen'), 10), label(313, 228, k('app.tube'), 10));
  box.querySelector('#pic').append(pic);
  const draw = () => {
    const f = FLAMES.find((x) => x.metal === (salt === 'unknown' ? unknown : salt));
    bn.paint(held && f ? f.hex : null);
    bn.flame.classList.remove('flick');
    if (held && f && !calm()) { void bn.flame.getBoundingClientRect(); bn.flame.classList.add('flick'); }
    wire.setAttribute('transform', held ? 'translate(116 104)' : 'translate(196 44)');
    lp.wet(f && !held ? SOLN(f.metal) : null);
    sol.set(0.6, f ? SOLN(f.metal) : '#e0f2fe');
    tag.textContent = salt === 'unknown' ? '?' : salt ? FORMULA[salt] : '';
    box.querySelectorAll('[data-m]').forEach((b) => { const on = b.dataset.m === salt; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    box.querySelector('#hold').disabled = !salt || held;
    box.querySelector('#ids').hidden = !(salt === 'unknown' && held);
    const colour = !held || !f ? '' : salt === 'unknown' ? k('flame.look') : k(`fc.${f.colour}`);
    nums(box, [[k('flame.salt'), salt === 'unknown' ? k('flame.unknown') : salt ? k(`salt.${salt}`) : k('flame.dip')],
      ...(colour ? [[k('flame.colour'), colour]] : []), [k('flame.found'), `${found.size} / 2`]]);
    box.querySelector('#fb').textContent = fb;
    goal(box, t, 'chemlab.flame', found.size >= 2);
  };
  box.querySelectorAll('[data-m]').forEach((b) => (b.onclick = () => {
    salt = b.dataset.m; held = false; fb = '';
    if (salt === 'unknown') {
      const pool = UNKNOWNS.filter((m) => m !== last && !found.has(m));
      unknown = last = pool[Math.floor(Math.random() * pool.length)];
    }
    draw();
  }));
  box.querySelector('#hold').onclick = () => { held = true; draw(); };
  box.querySelectorAll('[data-id]').forEach((b) => (b.onclick = () => {
    const m = b.dataset.id;
    if (m === unknown) { found.add(m); fb = `✓ ${k('flame.right', { m: k(`metal.${m}`) })}`; } else fb = k('flame.wrong');
    draw();
  }));
  draw();
}
