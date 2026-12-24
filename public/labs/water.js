// Water cycle: four steps; each lights up its part of the picture with a short explanation.
import { svg, calm } from './index.js';

const STEPS = ['evaporation', 'condensation', 'precipitation', 'collection'];

export default function water(el, { t }) {
  let step = -1, timer = null;
  el.innerHTML = `
    <div class="lab-svg" id="pic"></div>
    <div class="lab-row" role="radiogroup" aria-label="${t('lab.water.name')}">${STEPS.map((s, i) =>
      `<button type="button" role="radio" class="btn ghost small" data-s="${i}">${i + 1}. ${t(`lab.water.${s}`)}</button>`).join('')}
      <button class="btn accent" id="play">${t('lab.water.play')}</button></div>
    <p class="lab-say" id="say" aria-live="polite">${t('lab.water.start')}</p>`;
  const pic = svg('svg', { viewBox: '0 0 400 240', role: 'img', 'aria-label': t('lab.water.name') });
  const layer = (id) => { const g = svg('g', { id, style: calm() ? '' : 'transition:opacity .4s' }); pic.append(g); return g; };
  pic.append(svg('rect', { x: 0, y: 0, width: 400, height: 240, fill: '#e0f2fe' }));
  pic.append(svg('path', { d: 'M180 240 L260 110 L330 240 Z', fill: '#65a30d' }), svg('path', { d: 'M250 240 L320 140 L400 240 Z', fill: '#4d7c0f' }));
  pic.append(svg('path', { d: 'M0 195 Q100 185 200 200 L200 240 L0 240 Z', fill: '#0284c7' }));
  pic.append(svg('circle', { cx: 50, cy: 45, r: 26, fill: '#facc15' }));
  const evap = layer('evap');
  [60, 100, 140].forEach((x) => evap.append(svg('path', { d: `M${x} 180 q-8 -15 0 -30 q8 -15 0 -30`, fill: 'none', stroke: '#0369a1', 'stroke-width': 3, 'stroke-dasharray': '6 6' })));
  const cloud = layer('cloud');
  [[150, 50, 28], [180, 40, 32], [212, 50, 26], [235, 60, 20]].forEach(([cx, cy, r]) => cloud.append(svg('circle', { cx, cy, r, fill: '#fff', stroke: '#94a3b8', 'stroke-width': 2 })));
  const rain = layer('rain');
  for (let i = 0; i < 9; i++) rain.append(svg('line', { x1: 160 + i * 10, y1: 80 + (i % 3) * 8, x2: 155 + i * 10, y2: 100 + (i % 3) * 8, stroke: '#0369a1', 'stroke-width': 3, 'stroke-linecap': 'round' }));
  const river = layer('river');
  river.append(svg('path', { d: 'M265 120 Q240 160 225 175 Q205 190 180 198', fill: 'none', stroke: '#0284c7', 'stroke-width': 6, 'stroke-linecap': 'round' }));
  el.querySelector('#pic').append(pic);
  const parts = [evap, cloud, rain, river];
  const draw = () => {
    parts.forEach((g, i) => g.setAttribute('opacity', step === -1 || i === step ? 1 : 0.15));
    el.querySelectorAll('[data-s]').forEach((b) => { const on = Number(b.dataset.s) === step; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
    if (step >= 0) el.querySelector('#say').textContent = t(`lab.water.${STEPS[step]}.say`);
  };
  el.querySelectorAll('[data-s]').forEach((b) => (b.onclick = () => { clearInterval(timer); step = Number(b.dataset.s); draw(); }));
  el.querySelector('#play').onclick = () => {
    clearInterval(timer);
    step = 0; draw();
    timer = setInterval(() => { if (!el.isConnected || step === 3) return clearInterval(timer); step += 1; draw(); }, calm() ? 2500 : 4000);
  };
  draw();
}
