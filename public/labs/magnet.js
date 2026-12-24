// Magnetic fields: a current in a straight wire and in a coil (solenoid). Field lines and the strength in tesla.
import { svg, range, bindRanges, fmt, goal, nums } from './index.js';
import { wireField, solenoidField } from './logic.js';

export default function magnet(el, { t }) {
  let coil = false;
  el.innerHTML = `<div class="lab-row"><button class="btn small ghost" data-c="0">${t('lab.magnet.wire')}</button><button class="btn small ghost" data-c="1">${t('lab.magnet.coil')}</button></div>
    <div class="lab-svg narrow" id="pic"></div>
    <div class="lab-row">${range('I', t('lab.magnet.current'), -10, 10, 0.5, 5)}${range('n', t('lab.magnet.turns'), 100, 2000, 100, 500)}${range('r', t('lab.magnet.dist'), 1, 10, 0.5, 2)}</div>
    <div class="lab-nums" id="nums" aria-live="polite"></div><p class="lab-goal" id="goal"></p>`;
  const pic = svg('svg', { viewBox: '0 0 260 220', role: 'img', 'aria-label': t('lab.magnet.name') });
  const g = svg('g');
  pic.append(g);
  el.querySelector('#pic').append(pic);
  const draw = () => {
    const { I, n, r } = get();
    el.querySelector('#I-v').textContent = `${I} A`; el.querySelector('#n-v').textContent = n; el.querySelector('#r-v').textContent = `${r} cm`;
    el.querySelector('#n').closest('label').hidden = !coil; el.querySelector('#r').closest('label').hidden = coil;
    el.querySelectorAll('[data-c]').forEach((b) => b.classList.toggle('on', (b.dataset.c === '1') === coil));
    const B = coil ? solenoidField(n, Math.abs(I)) : wireField(Math.abs(I), r / 100), op = Math.min(1, 0.2 + Math.abs(I) / 10);
    g.replaceChildren();
    if (!coil) {
      for (const R of [25, 50, 75, 100]) g.append(svg('circle', { cx: 130, cy: 110, r: R, fill: 'none', stroke: '#2563eb', opacity: op, 'stroke-width': 2, 'stroke-dasharray': I ? '' : '2 6' }));
      // Current out of the page (dot) or into it (cross); field turns anticlockwise for out-of-page current.
      g.append(svg('circle', { cx: 130, cy: 110, r: 10, fill: 'var(--card)', stroke: 'currentColor', 'stroke-width': 2 }),
        I >= 0 ? svg('circle', { cx: 130, cy: 110, r: 3, fill: 'currentColor' }) : svg('path', { d: 'M124 104 L136 116 M136 104 L124 116', stroke: 'currentColor', 'stroke-width': 2 }));
      if (I) g.append(svg('path', { d: I > 0 ? 'M180 60 l8 -12 l4 14 z' : 'M180 60 l14 -2 l-10 -10 z', fill: '#2563eb' }));
      g.append(svg('circle', { cx: 130 + r * 10, cy: 110, r: 4, fill: '#dc2626' }));
    } else {
      for (let k = 0; k < 7; k++) g.append(svg('ellipse', { cx: 70 + k * 20, cy: 110, rx: 8, ry: 40, fill: 'none', stroke: '#b45309', 'stroke-width': 3 }));
      for (const y of [95, 110, 125]) g.append(svg('line', { x1: 20, x2: 240, y1: y, y2: y, stroke: '#2563eb', opacity: op, 'stroke-width': 2 }));
      const [nL, sL] = I >= 0 ? ['N', 'S'] : ['S', 'N'];
      for (const [x, s] of [[240, nL], [20, sL]]) { const tx = svg('text', { x, y: 70, 'text-anchor': 'middle', 'font-size': 18, 'font-weight': 800 }); tx.textContent = I ? s : ''; g.append(tx); }
    }
    nums(el, [[t('lab.magnet.field'), `${fmt(B * 1000, 3)} mT`]]);
    goal(el, t, 'magnet', coil && B >= 0.01);
  };
  const get = bindRanges(el, ['I', 'n', 'r'], () => draw());
  el.querySelectorAll('[data-c]').forEach((b) => (b.onclick = () => { coil = b.dataset.c === '1'; draw(); }));
  draw();
}
