// Plants: a plant needs light, water and air. Toggle each, then step through simulated days to see it grow or wilt.
import { svg, calm } from './index.js';
import { plantDay } from './logic.js';

const NEEDS = ['light', 'water', 'air'];

export default function plants(el, { t }) {
  const need = { light: true, water: true, air: true };
  let health = 50, day = 0, timer = null;
  el.innerHTML = `
    <div class="lab-svg" id="pic"></div>
    <div class="lab-row">${NEEDS.map((k) => `<button type="button" class="btn ghost" data-k="${k}"></button>`).join('')}</div>
    <div class="lab-row"><button class="btn accent" id="next">${t('lab.plants.next')}</button>
      <button class="btn ghost" id="week">${t('lab.plants.week')}</button>
      <button class="btn ghost" id="reset">${t('lab.plants.reset')}</button></div>
    <p class="lab-big" id="day" aria-live="polite"></p>
    <p class="lab-say" id="say" aria-live="polite"></p>`;
  const q = (s) => el.querySelector(s);
  const pic = svg('svg', { viewBox: '0 0 300 240', role: 'img' });
  q('#pic').append(pic);
  const draw = () => {
    const { light, water, air } = need, h = health, stemH = 20 + h * 1.1, y = 190 - stemH;
    const leaf = h >= 40 ? '#16a34a' : h >= 20 ? '#a3a380' : '#92400e', droop = h >= 40 ? 25 : 65;
    pic.replaceChildren();
    pic.append(svg('rect', { width: 300, height: 240, fill: light ? '#e0f2fe' : '#1e293b' }),
      light ? svg('circle', { cx: 40, cy: 40, r: 22, fill: '#facc15' }) : svg('circle', { cx: 40, cy: 40, r: 16, fill: '#e2e8f0' }),
      svg('rect', { x: 0, y: 190, width: 300, height: 50, fill: water ? '#78350f' : '#d6b98c' }));
    if (water) for (const x of [95, 120, 180, 205]) pic.append(svg('path', { d: `M${x} 170 q-5 9 0 14 q5 -5 0 -14z`, fill: '#0284c7' }));
    pic.append(svg('path', { d: `M150 190 Q${h ? 150 : 165} ${190 - stemH / 2} ${h ? 150 : 175} ${y}`, fill: 'none', stroke: h ? '#15803d' : '#92400e', 'stroke-width': 7, 'stroke-linecap': 'round' }));
    const tipX = h ? 150 : 175;
    for (const s of [-1, 1]) pic.append(svg('ellipse', { cx: tipX + s * 24, cy: y + 4, rx: 26, ry: 10, fill: leaf, transform: `rotate(${s * droop} ${tipX} ${y + 4})` }));
    if (!air) pic.append(svg('rect', { x: 70, y: 40, width: 160, height: 150, rx: 18, fill: 'rgba(148,163,184,.35)', stroke: '#64748b', 'stroke-width': 4 }),
      svg('rect', { x: 130, y: 30, width: 40, height: 12, rx: 4, fill: '#64748b' }));
    pic.setAttribute('aria-label', t('lab.plants.name'));
    NEEDS.forEach((k) => {
      const b = q(`[data-k=${k}]`);
      b.textContent = `${t(`lab.plants.${k}`)}: ${t(need[k] ? 'lab.plants.on' : 'lab.plants.off')}`;
      b.classList.toggle('on', need[k]); b.setAttribute('aria-pressed', need[k]);
    });
    q('#day').textContent = t('lab.plants.day', { n: day });
    const missing = NEEDS.filter((k) => !need[k]).map((k) => t(`lab.plants.${k}`)).join(', ');
    q('#say').textContent = h === 0 ? t('lab.plants.dead') : missing ? t('lab.plants.wilt', { what: missing }) : t('lab.plants.grow');
  };
  const step = () => { if (health > 0) { health = plantDay(health, need); day += 1; } draw(); };
  NEEDS.forEach((k) => (q(`[data-k=${k}]`).onclick = () => { need[k] = !need[k]; draw(); }));
  q('#next').onclick = () => { clearInterval(timer); step(); };
  q('#week').onclick = () => {
    clearInterval(timer);
    if (calm()) { for (let i = 0; i < 7; i++) step(); return; }
    let i = 0;
    timer = setInterval(() => { if (!el.isConnected || ++i > 7) return clearInterval(timer); step(); }, 700);
  };
  q('#reset').onclick = () => { clearInterval(timer); health = 50; day = 0; draw(); };
  draw();
}
