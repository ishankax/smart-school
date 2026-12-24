// Parts of the body: a name is shown; tap that part on the drawing of a child.
import { svg, goal } from './index.js';

// Part: [x, y] of its hot spot in the 200 x 300 drawing.
const PARTS = { head: [100, 40], eye: [90, 36], ear: [123, 42], nose: [100, 46], mouth: [100, 58], neck: [100, 80], shoulder: [66, 96],
  chest: [100, 120], arm: [52, 135], elbow: [46, 150], hand: [38, 190], stomach: [100, 160], knee: [86, 236], leg: [86, 212], foot: [84, 284] };

export default function body(el, { t }) {
  const right = new Set();
  let want = '';
  el.innerHTML = `<p class="lab-big" id="ask" aria-live="polite"></p><div class="lab-svg narrow" id="pic"></div>
    <p class="lab-say" id="say" aria-live="polite"></p><p class="lab-goal" id="goal"></p>`;
  const s = svg('svg', { viewBox: '0 0 200 300', role: 'img', 'aria-label': t('lab.body.name') });
  const skin = { fill: '#d6a77a', stroke: '#7c4a21', 'stroke-width': 2 };
  s.append(svg('circle', { cx: 100, cy: 44, r: 26, ...skin }), svg('rect', { x: 92, y: 68, width: 16, height: 16, ...skin }),
    svg('rect', { x: 66, y: 84, width: 68, height: 96, rx: 14, fill: '#60a5fa', stroke: '#1e3a8a', 'stroke-width': 2 }),
    svg('path', { d: 'M68 92 L40 150 L36 192 M132 92 L160 150 L164 192', stroke: '#d6a77a', 'stroke-width': 14, 'stroke-linecap': 'round', fill: 'none' }),
    svg('path', { d: 'M86 178 L86 280 M114 178 L114 280', stroke: '#d6a77a', 'stroke-width': 18, 'stroke-linecap': 'round' }),
    svg('rect', { x: 70, y: 176, width: 60, height: 34, rx: 6, fill: '#1e3a8a' }),
    svg('circle', { cx: 90, cy: 38, r: 3, fill: '#1f2937' }), svg('circle', { cx: 110, cy: 38, r: 3, fill: '#1f2937' }),
    svg('path', { d: 'M92 58 Q100 64 108 58', stroke: '#7c4a21', 'stroke-width': 2, fill: 'none' }), svg('ellipse', { cx: 126, cy: 44, rx: 4, ry: 7, ...skin }));
  Object.entries(PARTS).forEach(([k, [x, y]]) => {
    const spot = svg('circle', { cx: x, cy: y, r: 9, fill: 'rgba(249,115,22,.35)', stroke: '#f97316', 'stroke-width': 2, style: 'cursor:pointer', tabindex: 0, role: 'button', 'aria-label': t(`lab.body.${k}`) });
    spot.onclick = () => tap(k, spot);
    s.append(spot);
  });
  el.querySelector('#pic').append(s);
  const q = (x) => el.querySelector(x);
  const fresh = () => {
    const left = Object.keys(PARTS).filter((k) => !right.has(k));
    want = left[Math.floor(Math.random() * left.length)] || Object.keys(PARTS)[0];
    q('#ask').textContent = t('lab.body.find', { part: t(`lab.body.${want}`) });
  };
  const tap = (k, spot) => {
    const ok = k === want;
    q('#say').textContent = ok ? t('lab.body.yes') : t('lab.body.no', { part: t(`lab.body.${k}`) });
    if (ok) { right.add(k); spot.setAttribute('fill', 'rgba(34,197,94,.6)'); setTimeout(fresh, 700); }
    goal(el, t, 'body', right.size >= 10);
  };
  goal(el, t, 'body', false);
  fresh();
}
