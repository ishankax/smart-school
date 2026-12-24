// Sun and shadows: move the time from 6 am to 6 pm; the sun crosses the sky from east to west and the shadow of a
// stick changes length and side. Near noon in Sri Lanka the sun is almost overhead and the shadow is tiny.
import { svg, range, bindRanges, goal, nums, fmt } from './index.js';
import { shadow } from './logic.js';

export default function shadows(el, { t }) {
  const met = new Set();
  el.innerHTML = `<div class="lab-svg" id="pic"></div><div class="lab-row">${range('h', t('lab.shadows.time'), 6, 18, 0.25, 8)}</div>
    <div class="lab-nums" id="nums" aria-live="polite"></div><p class="lab-goal" id="goal"></p>`;
  const pic = svg('svg', { viewBox: '0 0 320 180', role: 'img', 'aria-label': t('lab.shadows.name') });
  const sky = svg('rect', { x: 0, y: 0, width: 320, height: 150 });
  const sun = svg('circle', { r: 14, fill: '#facc15', stroke: '#f59e0b', 'stroke-width': 3 });
  const sh = svg('path', { fill: 'rgba(0,0,0,.35)' });
  const lbl = (x, k) => { const s = svg('text', { x, y: 172, 'text-anchor': 'middle', 'font-size': 12, fill: 'currentColor' }); s.textContent = t(`lab.shadows.${k}`); return s; };
  pic.append(sky, svg('path', { d: 'M20 150 A140 140 0 0 1 300 150', fill: 'none', stroke: 'rgba(0,0,0,.15)', 'stroke-dasharray': '4 4' }), sun,
    svg('rect', { x: 0, y: 150, width: 320, height: 30, fill: '#86efac' }), sh, svg('rect', { x: 157, y: 100, width: 6, height: 50, fill: '#78350f' }), lbl(20, 'east'), lbl(300, 'west'));
  el.querySelector('#pic').append(pic);
  const get = bindRanges(el, ['h'], () => draw());
  const draw = () => {
    const { h } = get(), s = shadow(h), a = (Math.PI * (h - 6)) / 12;
    const hh = Math.floor(h), mm = Math.round((h - hh) * 60);
    el.querySelector('#h-v').textContent = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    sun.setAttribute('cx', 160 - 140 * Math.cos(a)); sun.setAttribute('cy', 150 - 120 * Math.sin(a));
    sky.setAttribute('fill', s.elev < 12 ? '#fdba74' : '#bae6fd');
    const L = Math.min(150, (Number.isFinite(s.len) ? s.len : 99) * 50), dir = s.side === 'west' ? 1 : -1;
    sh.setAttribute('d', s.side === 'under' ? 'M152 150 h16 v3 h-16 Z' : `M160 144 L${160 + dir * L} 150 L160 156 Z`);
    nums(el, [[t('lab.shadows.height'), `${s.elev}°`], [t('lab.shadows.length'), Number.isFinite(s.len) ? `${fmt(s.len)} m` : t('lab.shadows.long')],
      [t('lab.shadows.side'), t(`lab.shadows.${s.side}`)]]);
    if (h <= 8) met.add('am'); if (Math.abs(h - 12) < 0.3) met.add('noon'); if (h >= 16) met.add('pm');
    goal(el, t, 'shadows', met.size === 3);
  };
  draw();
}
