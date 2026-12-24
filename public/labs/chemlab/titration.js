// Experiment 3, titration: 0.100 mol/dm3 NaOH from a burette into 25.0 cm3 of an acid of unknown concentration.
// Rough titre, then two titres that agree within 0.10 cm3, then the child works out the acid concentration.
import { svg, goal, nums } from '../index.js';
import { COLOURS, tint, titrationPH, pickConc, reading, parseAnswer } from './logic.js';
import { burette, zoom, flask, label } from './apparatus.js';
const CB = 0.1, VA = 25, FULL = 1000; // burette in 0.05 cm3 ticks: 1000 ticks = 50.00 cm3
export default function titration(box, { t, k }) {
  let weak = false, indic = 'phenol', ca = pickConc(), start = 0, now = 0, rows = [], right = false, met = false;
  const pressed = (sel, on) => box.querySelectorAll(sel).forEach((b) => { const v = on(b); b.classList.toggle('on', v); b.setAttribute('aria-pressed', String(v)); });
  box.innerHTML = `<div class="lab-row" role="group" aria-label="${k('app.flask')}">
      <button class="btn small ghost" data-a="hcl" aria-pressed="false">${k('titr.hcl')}</button><button class="btn small ghost" data-a="ethanoic" aria-pressed="false">${k('titr.ethanoic')}</button></div>
    <div class="lab-row" role="group" aria-label="${k('colour')}">${['phenol', 'methylorange'].map((n) =>
      `<button class="btn small ghost" data-i="${n}" aria-pressed="false">${k(`indic.${n}`)}</button>`).join('')}</div>
    <p class="small" id="has"></p><div class="lab-svg" id="pic"></div>
    <div class="lab-row" role="group" aria-label="${k('app.burette')}"><button class="btn small" id="fast">${k('titr.fast')} +1.00</button>
      <button class="btn small" id="slow">${k('titr.slow')} +0.10</button><button class="btn small" id="drop">${k('titr.drop')} +0.05</button></div>
    <div class="lab-row"><button class="btn small accent" id="rec">${k('titr.record')}</button><button class="btn small ghost" id="newf">${k('titr.newflask')}</button></div>
    <div class="lab-nums" id="nums" aria-live="polite"></div><p class="chem-note" id="why" hidden>${k('titr.why')}</p>
    <h3 class="small">${k('titr.results')}</h3><div class="chem-wrap" id="tab"></div>
    <div class="lab-row"><label for="ans">${k('titr.answer')}</label><input class="chem-in" id="ans" type="text" inputmode="decimal" autocomplete="off">
      <button class="btn small" id="chk">${k('titr.check')}</button></div>
    <p class="lab-say" id="fb" aria-live="polite"></p><p class="lab-goal" id="goal"></p>`;
  const pic = svg('svg', { viewBox: '0 0 360 360', role: 'img', 'aria-label': `${k('titr.name')}: ${k('app.burette')}, ${k('app.flask')}` });
  const bur = burette(110, 30), zm = zoom(212, 34, 120, 150), fl = flask(118, 262, 20, 52, 110);
  // Retort stand and clamp, the burette above the conical flask, and a white tile under the flask.
  pic.append(svg('rect', { x: 34, y: 12, width: 6, height: 338, fill: '#64748b' }), svg('rect', { x: 14, y: 344, width: 190, height: 8, rx: 2, fill: '#64748b' }),
    svg('rect', { x: 40, y: 60, width: 70, height: 6, fill: '#64748b' }), svg('rect', { x: 60, y: 334, width: 116, height: 6, fill: '#f8fafc', stroke: 'var(--line)' }),
    bur.g, fl.g, zm.g, label(118, 12, k('app.burette'), 10), label(272, 26, k('titr.reading'), 10), label(272, 300, k('app.flask'), 10));
  box.querySelector('#pic').append(pic);
  const titres = () => rows.slice(1).map((r) => r.f - r.i); // the rough titre is not used
  const pair = () => {
    const ts = titres();
    let best = null;
    ts.forEach((a, i) => ts.slice(i + 1).forEach((b) => { if (Math.abs(a - b) <= 2 && (!best || Math.abs(a - b) < Math.abs(best[0] - best[1]))) best = [a, b]; }));
    return best;
  };
  const draw = () => {
    const vb = (now - start) * 0.05, pH = titrationPH({ weak, ca, va: VA, cb: CB, vb }), c = tint(indic, pH);
    bur.set(now * 0.05); zm.set(now * 0.05, `${reading(now)} cm³`);
    fl.set(Math.min(1, (VA + vb) / 70), COLOURS[c]);
    pressed('[data-a]', (b) => (b.dataset.a === 'ethanoic') === weak);
    pressed('[data-i]', (b) => b.dataset.i === indic);
    box.querySelector('#has').textContent = `${k('titr.burhas')} ${k('titr.flaskhas', { acid: k(weak ? 'titr.ethanoic' : 'titr.hcl'), ind: k(`indic.${indic}`) })}`;
    box.querySelector('#why').hidden = !(weak && indic === 'methylorange');
    ['fast', 'slow', 'drop'].forEach((id) => (box.querySelector(`#${id}`).disabled = now >= FULL));
    const p = pair();
    nums(box, [[k('titr.reading'), `${reading(now)} cm³`], [k('neut.added'), `${vb.toFixed(2)} cm³`], [k('colour'), k(`c.${c}`)],
      ...(now >= FULL ? [[k('titr.empty'), '']] : []), [p ? k('titr.concord') : k('titr.need'), '']]);
    box.querySelector('#tab').innerHTML = rows.length ? `<table class="chem-table"><tr><th></th><th>${k('titr.initial')}</th><th>${k('titr.final')}</th><th>${k('titr.titre')}</th></tr>${rows.map((r, i) =>
      `<tr><td>${i ? i : k('titr.rough')}</td><td>${reading(r.i)}</td><td>${reading(r.f)}</td><td>${reading(r.f - r.i)}</td></tr>`).join('')}${p
      ? `<tr><td colspan="3">${k('titr.mean')}</td><td><b>${((p[0] + p[1]) * 0.025).toFixed(2)}</b></td></tr>` : ''}</table>` : '';
    if (p && right) met = true;
    goal(box, t, 'chemlab.titr', met);
  };
  const fresh = () => { start = now = now > 500 ? 0 : now; }; // new flask; refill the burette when less than 25 cm3 is left
  const reset = () => { rows = []; start = now = 0; right = false; box.querySelector('#fb').textContent = ''; box.querySelector('#ans').value = ''; };
  const add = (d) => { now = Math.min(FULL, now + d); draw(); };
  box.querySelector('#fast').onclick = () => add(20);
  box.querySelector('#slow').onclick = () => add(2);
  box.querySelector('#drop').onclick = () => add(1);
  box.querySelector('#rec').onclick = () => { if (now > start) { rows.push({ i: start, f: now }); fresh(); } draw(); };
  box.querySelector('#newf').onclick = () => { fresh(); draw(); };
  box.querySelectorAll('[data-a]').forEach((b) => (b.onclick = () => { weak = b.dataset.a === 'ethanoic'; ca = pickConc(); reset(); draw(); }));
  box.querySelectorAll('[data-i]').forEach((b) => (b.onclick = () => { indic = b.dataset.i; reset(); draw(); }));
  const check = () => {
    const v = parseAnswer(box.querySelector('#ans').value), fb = box.querySelector('#fb');
    if (v === null) fb.textContent = k('titr.bad');
    else if (Math.abs(v - ca) <= 0.02 * ca) { right = true; fb.textContent = `✓ ${k('titr.right', { c: ca.toFixed(3) })}`; }
    else fb.textContent = k('titr.wrong');
    draw();
  };
  box.querySelector('#chk').onclick = check;
  box.querySelector('#ans').onkeydown = (e) => { if (e.key === 'Enter') check(); };
  draw();
}
