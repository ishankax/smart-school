// Float or sink: guess first, then drop the thing in the water and see. Things lighter than the same amount of water float.
import { svg, goal } from './index.js';
import { DROP, floats } from './logic.js';

const COLOR = { wood: '#a16207', stone: '#78716c', coin: '#fbbf24', leaf: '#22c55e', ball: '#ef4444', key: '#9ca3af', coconut: '#713f12', egg: '#fef3c7', candle: '#fde68a', glass: '#bae6fd' };

export default function floatsink(el, { t }) {
  const right = new Set();
  let pick = 'wood', guess = null;
  el.innerHTML = `<div class="lab-row" id="things"></div><div class="lab-svg narrow" id="pic"></div>
    <div class="lab-row"><button class="btn ghost" data-g="1">${t('lab.floatsink.willFloat')}</button><button class="btn ghost" data-g="0">${t('lab.floatsink.willSink')}</button></div>
    <p class="lab-say" id="say" aria-live="polite"></p><p class="lab-goal" id="goal"></p>`;
  const pic = svg('svg', { viewBox: '0 0 200 200', role: 'img', 'aria-label': t('lab.floatsink.name') });
  const thing = svg('circle', { cx: 100, r: 16, stroke: '#1f2937', 'stroke-width': 2 });
  pic.append(svg('rect', { x: 30, y: 60, width: 140, height: 130, fill: 'none', stroke: 'currentColor', 'stroke-width': 3 }),
    svg('rect', { x: 32, y: 90, width: 136, height: 98, fill: '#7dd3fc', opacity: 0.6 }), thing);
  el.querySelector('#pic').append(pic);
  const q = (s) => el.querySelector(s);
  const place = (y) => thing.setAttribute('cy', y);
  const choose = (k) => {
    pick = k; guess = null; place(30); thing.setAttribute('fill', COLOR[k]); q('#say').textContent = '';
    q('#things').innerHTML = Object.keys(DROP).map((x) => `<button class="btn small ${x === k ? 'on' : 'ghost'}" data-k="${x}">${t(`lab.floatsink.${x}`)}</button>`).join('');
    q('#things').querySelectorAll('[data-k]').forEach((b) => (b.onclick = () => choose(b.dataset.k)));
  };
  el.querySelectorAll('[data-g]').forEach((b) => (b.onclick = () => {
    guess = b.dataset.g === '1';
    const f = floats(DROP[pick], 1) !== null;
    place(f ? 92 : 172);
    const ok = guess === f;
    if (ok) right.add(pick);
    q('#say').textContent = `${t(f ? 'lab.floatsink.floats' : 'lab.floatsink.sinks', { thing: t(`lab.floatsink.${pick}`) })} ${ok ? t('lab.floatsink.good') : t('lab.floatsink.oops')}`;
    goal(el, t, 'floatsink', right.size >= 6);
  }));
  goal(el, t, 'floatsink', false);
  choose('wood');
}
