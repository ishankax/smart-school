// Number bases: switch 8 bits on and off and read the number in binary, octal, decimal and hexadecimal.
import { goal, nums } from './index.js';
import { toBase } from './logic.js';

export default function binary(el, { t }) {
  const bits = [0, 0, 0, 0, 1, 1, 0, 1];
  let target = 0;
  const fresh = () => { target = 1 + Math.floor(Math.random() * 254); };
  fresh();
  el.innerHTML = `<div class="lab-row" id="bits" style="gap:4px"></div>
    <div class="lab-nums" id="nums" aria-live="polite"></div>
    <div class="lab-row"><span id="ask"></span><button class="btn ghost" id="new">${t('lab.binary.new')}</button></div><p class="lab-goal" id="goal"></p>`;
  const draw = () => {
    const n = bits.reduce((s, v) => s * 2 + v, 0);
    el.querySelector('#bits').innerHTML = bits.map((v, i) => `<button class="btn ${v ? '' : 'ghost'}" data-i="${i}" style="min-width:52px;flex-direction:column;padding:4px">
      <b style="font-size:22px">${v}</b><small>${2 ** (7 - i)}</small></button>`).join('');
    el.querySelectorAll('[data-i]').forEach((x) => (x.onclick = () => { bits[x.dataset.i] ^= 1; draw(); }));
    nums(el, [[t('lab.binary.bin'), toBase(n, 2).padStart(8, '0')], [t('lab.binary.oct'), toBase(n, 8)], [t('lab.binary.dec'), n], [t('lab.binary.hex'), toBase(n, 16)]]);
    el.querySelector('#ask').textContent = t('lab.binary.make', { n: target });
    goal(el, t, 'binary', n === target);
  };
  el.querySelector('#new').onclick = () => { fresh(); draw(); };
  draw();
}
