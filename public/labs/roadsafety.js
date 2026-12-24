// Crossing the road: wait for the green man at the crossing, look right, left and right again, then cross.
// In Sri Lanka vehicles drive on the left, so the nearest traffic comes from the right.
import { svg, goal } from './index.js';

export default function roadsafety(el, { t }) {
  let green = false, looks = [], safe = 0, timer = 0, x = 0;
  const LOOK = ['right', 'left', 'right'];
  el.innerHTML = `<div class="lab-svg" id="pic"></div>
    <div class="lab-row"><button class="btn ghost" data-l="right">${t('lab.roadsafety.lookRight')}</button><button class="btn ghost" data-l="left">${t('lab.roadsafety.lookLeft')}</button>
    <button class="btn" id="cross">${t('lab.roadsafety.cross')}</button></div>
    <p class="small soft" id="looks"></p><p class="lab-say" id="say" aria-live="polite"></p><p class="lab-goal" id="goal"></p>`;
  const q = (s) => el.querySelector(s);
  const pic = svg('svg', { viewBox: '0 0 320 170', role: 'img', 'aria-label': t('lab.roadsafety.name') });
  const man = svg('rect', { x: 284, y: 14, width: 22, height: 22, rx: 4 });
  const car = svg('rect', { y: 92, width: 46, height: 24, rx: 6, fill: '#ef4444' });
  const kid = svg('circle', { cx: 160, cy: 155, r: 9, fill: '#f97316' });
  pic.append(svg('rect', { x: 0, y: 60, width: 320, height: 80, fill: '#4b5563' }),
    ...Array.from({ length: 6 }, (_, i) => svg('rect', { x: 136, y: 64 + i * 13, width: 48, height: 7, fill: '#fff' })),
    svg('rect', { x: 280, y: 8, width: 30, height: 34, rx: 4, fill: '#111827' }), man, car, kid);
  q('#pic').append(pic);
  const tick = () => {
    green = !green;
    man.setAttribute('fill', green ? '#22c55e' : '#ef4444');
    q('#say').textContent = green ? t('lab.roadsafety.greenMan') : t('lab.roadsafety.redMan');
  };
  const move = () => { if (!green) { x = (x + 6) % 360; car.setAttribute('x', 320 - x); } else car.setAttribute('x', 40); };
  tick();
  // Timers stop themselves once the lab leaves the page.
  const every = (f, ms) => { const id = setInterval(() => (el.isConnected ? f() : clearInterval(id)), ms); return id; };
  timer = every(tick, 4000);
  every(move, 60);
  el.querySelectorAll('[data-l]').forEach((b) => (b.onclick = () => {
    looks.push(b.dataset.l); looks = looks.slice(-3);
    q('#looks').textContent = looks.map((l) => t(`lab.roadsafety.${l}`)).join(', ');
  }));
  q('#cross').onclick = () => {
    const looked = looks.join() === LOOK.join();
    if (!green) q('#say').textContent = t('lab.roadsafety.wait');
    else if (!looked) q('#say').textContent = t('lab.roadsafety.look');
    else { safe++; kid.setAttribute('cy', 50); q('#say').textContent = t('lab.roadsafety.safe'); setTimeout(() => kid.setAttribute('cy', 155), 1500); }
    looks = []; q('#looks').textContent = '';
    goal(el, t, 'roadsafety', safe >= 3);
  };
  goal(el, t, 'roadsafety', false);
}
