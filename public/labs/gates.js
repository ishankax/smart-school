// Logic gates: tap the two inputs and pick a gate; the lamp shows the output and the truth table marks the row.
import { goal, nums } from './index.js';
import { GATES } from './logic.js';

export default function gates(el, { t }) {
  let gate = 'AND', a = 0, b = 0;
  const seen = new Set();
  el.innerHTML = `<div class="lab-row">${Object.keys(GATES).map((g) => `<button class="btn small ghost" data-g="${g}">${g}</button>`).join('')}</div>
    <div class="lab-row"><button class="btn" id="a"></button><button class="btn" id="b"></button><span class="lab-big" id="out"></span></div>
    <table id="tt" style="border-collapse:collapse;text-align:center;margin:8px 0"></table>
    <div class="lab-nums" id="nums" aria-live="polite"></div><p class="lab-goal" id="goal"></p>`;
  const td = (v, on) => `<td style="border:1px solid var(--line);padding:6px 14px;${on ? 'background:var(--muted);font-weight:800' : ''}">${v}</td>`;
  const draw = () => {
    const f = GATES[gate], one = gate === 'NOT', y = one ? f(a) : f(a, b);
    if (gate === 'XOR') seen.add(`${a}${b}`);
    el.querySelectorAll('[data-g]').forEach((x) => x.classList.toggle('on', x.dataset.g === gate));
    el.querySelector('#a').textContent = `A = ${a}`;
    el.querySelector('#b').textContent = `B = ${b}`;
    el.querySelector('#b').hidden = one;
    el.querySelector('#out').textContent = `${t('lab.gates.out')}: ${y} ${y ? '💡' : '○'}`;
    const rows = one ? [[0], [1]] : [[0, 0], [0, 1], [1, 0], [1, 1]];
    el.querySelector('#tt').innerHTML = `<tr>${(one ? ['A'] : ['A', 'B']).map((h) => td(h)).join('')}${td(gate)}</tr>`
      + rows.map((r) => `<tr>${r.map((v) => td(v, r[0] === a && (one || r[1] === b))).join('')}${td(f(...r), r[0] === a && (one || r[1] === b))}</tr>`).join('');
    nums(el, [[t('lab.gates.rule'), t(`lab.gates.r.${gate}`)]]);
    goal(el, t, 'gates', seen.size === 4);
  };
  el.querySelectorAll('[data-g]').forEach((x) => (x.onclick = () => { gate = x.dataset.g; draw(); }));
  el.querySelector('#a').onclick = () => { a = 1 - a; draw(); };
  el.querySelector('#b').onclick = () => { b = 1 - b; draw(); };
  draw();
}
