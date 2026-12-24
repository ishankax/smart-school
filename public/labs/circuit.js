// Circuit: battery, switch and bulb. Tap wires to join them; the bulb lights only on a closed loop. A second round tests which objects conduct.
import { svg } from './index.js';
import { circuitClosed, ITEMS } from './logic.js';

const WIRES = ['M40 100 L40 40 L110 40', 'M190 40 L280 40 L280 96', 'M280 144 L280 200 L190 200', 'M40 140 L40 200 L90 200 M140 200 L190 200'];

export default function circuit(el, { t }) {
  const wires = [false, false, false, false];
  let sw = false, test = false, item = null, placed = false;
  el.innerHTML = `
    <div class="lab-svg" id="pic"></div>
    <div class="lab-row" id="build"><button type="button" class="btn ghost" id="sw"></button>
      <button type="button" class="btn accent" id="mode"></button></div>
    <div class="lab-row" id="items" hidden role="group" aria-label="${t('lab.circuit.pick')}">${ITEMS.map((i) =>
      `<button type="button" class="btn ghost" data-i="${i.id}">${t(`lab.circuit.item.${i.id}`)}</button>`).join('')}</div>
    <div class="lab-row" id="guess" hidden><button type="button" class="btn" data-g="1">${t('lab.circuit.yes')}</button>
      <button type="button" class="btn" data-g="0">${t('lab.circuit.no')}</button></div>
    <p class="lab-say" id="say" aria-live="polite"></p>`;
  const q = (s) => el.querySelector(s);
  const pic = svg('svg', { viewBox: '0 0 320 240', role: 'group', 'aria-label': t('lab.circuit.name') });
  q('#pic').append(pic);
  const cur = () => ITEMS.find((i) => i.id === item);
  const closed = () => (test ? circuitClosed([1, 1, 1, placed || 0], true, placed ? cur() : null) : circuitClosed(wires, sw));
  const draw = () => {
    const lit = closed();
    pic.replaceChildren();
    WIRES.forEach((d, i) => {
      const joined = test ? i < 3 || lit : wires[i];
      pic.append(svg('path', { d: d, fill: 'none', stroke: joined ? '#334155' : '#94a3b8', 'stroke-width': 6, 'stroke-linecap': 'round', 'stroke-dasharray': joined ? '' : '3 14' }));
      if (!test) {
        const hit = svg('path', { d: d, fill: 'none', stroke: 'transparent', 'stroke-width': 44, tabindex: 0, role: 'checkbox', 'aria-checked': joined,
          'aria-label': t('lab.circuit.wire', { i: i + 1 }), style: 'cursor:pointer' });
        hit.onclick = () => { wires[i] = !wires[i]; draw(); };
        hit.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); hit.onclick(); } };
        pic.append(hit);
      }
    });
    const on = test || sw;
    pic.append(svg('line', { x1: 110, y1: 40, x2: on ? 190 : 180, y2: on ? 40 : 12, stroke: '#334155', 'stroke-width': 6, 'stroke-linecap': 'round' }),
      svg('circle', { cx: 110, cy: 40, r: 5, fill: '#334155' }), svg('circle', { cx: 190, cy: 40, r: 5, fill: '#334155' }));
    pic.append(svg('rect', { x: 26, y: 100, width: 28, height: 40, rx: 4, fill: '#0e7c86' }), svg('rect', { x: 34, y: 94, width: 12, height: 6, fill: '#0e7c86' }));
    const plus = svg('text', { x: 60, y: 126, 'font-size': 20, 'font-weight': 800, fill: 'currentColor' }); plus.textContent = '+';
    pic.append(plus);
    if (lit) pic.append(svg('circle', { cx: 280, cy: 120, r: 40, fill: '#fde047', opacity: 0.45 }));
    pic.append(svg('circle', { cx: 280, cy: 120, r: 24, fill: lit ? '#facc15' : '#e2e8f0', stroke: '#334155', 'stroke-width': 4 }),
      svg('path', { d: 'M270 130 q5 -20 10 -4 q5 -16 10 4', fill: 'none', stroke: '#334155', 'stroke-width': 3 }));
    if (test && item) {
      pic.append(svg('rect', { x: 93, y: placed ? 190 : 150, width: 44, height: 20, rx: 6, fill: '#cbd5e1', stroke: '#334155', 'stroke-width': 3 }));
    }
    q('#sw').textContent = `${t('lab.circuit.switch')}: ${t(sw ? 'lab.circuit.on' : 'lab.circuit.off')}`;
    q('#sw').setAttribute('aria-pressed', sw); q('#sw').classList.toggle('on', sw);
    q('#sw').hidden = test;
    q('#mode').textContent = t(test ? 'lab.circuit.back' : 'lab.circuit.test');
    q('#items').hidden = !test;
    q('#guess').hidden = !(test && item && !placed);
    if (!test) q('#say').textContent = t(lit ? 'lab.circuit.lit' : 'lab.circuit.dark');
  };
  q('#sw').onclick = () => { sw = !sw; draw(); };
  q('#mode').onclick = () => { test = !test; item = null; placed = false; q('#say').textContent = test ? t('lab.circuit.pick') : ''; draw(); };
  el.querySelectorAll('[data-i]').forEach((b) => (b.onclick = () => {
    item = b.dataset.i; placed = false;
    q('#say').textContent = t('lab.circuit.ask', { item: t(`lab.circuit.item.${item}`) });
    draw();
  }));
  el.querySelectorAll('[data-g]').forEach((b) => (b.onclick = () => {
    const c = cur(), name = t(`lab.circuit.item.${item}`);
    placed = true;
    draw();
    q('#say').textContent = `${t(Boolean(Number(b.dataset.g)) === c.conducts ? 'lab.circuit.right' : 'lab.circuit.wrong')} ${t(c.conducts ? 'lab.circuit.conducts' : 'lab.circuit.insulates', { item: name })}`;
  }));
  draw();
}
