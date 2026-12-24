// Fractions: cut a roti (circle) or a bar into 2-12 equal parts, shade parts, read the fraction; a "make this fraction" challenge.
import { svg } from './index.js';
import { fractionsEqual } from './logic.js';

export default function fractions(el, { t }) {
  let n = 4, shape = 'circle', goal = null;
  const on = new Set();
  el.innerHTML = `
    <div class="lab-svg narrow" id="pic"></div>
    <p class="lab-big" id="frac" aria-live="polite"></p>
    <div class="lab-row" role="radiogroup" aria-label="${t('lab.fractions.name')}">
      ${['circle', 'bar'].map((s) => `<button type="button" role="radio" class="btn ghost" data-shape="${s}">${t(`lab.fractions.${s}`)}</button>`).join('')}
      <span class="stepper"><span class="small soft">${t('lab.fractions.parts')}</span>
        <button type="button" class="btn ghost" id="less" style="min-width:48px" aria-label="${t('lab.fractions.less')}">−</button>
        <b id="n"></b>
        <button type="button" class="btn ghost" id="more" style="min-width:48px" aria-label="${t('lab.fractions.more')}">+</button></span></div>
    <div class="lab-row"><button class="btn accent" id="ask">${t('lab.fractions.ask')}</button>
      <button class="btn" id="check" hidden>${t('lab.fractions.check')}</button></div>
    <p class="lab-say" id="say" aria-live="polite"></p>`;
  const q = (s) => el.querySelector(s);
  const pic = svg('svg', { viewBox: '0 0 300 300', role: 'group', 'aria-label': t('lab.fractions.name') });
  q('#pic').append(pic);
  const slice = (i) => {
    if (shape === 'bar') { // up to 6 per row so every part stays wide enough to tap
      const cols = Math.min(n, 6), rows = Math.ceil(n / cols), w = 280 / cols, h = Math.min(100, 220 / rows);
      return svg('rect', { x: 10 + (i % cols) * w, y: 150 - (rows * h) / 2 + Math.floor(i / cols) * h, width: w, height: h });
    }
    const pt = (k) => [150 + 130 * Math.sin((k * 2 * Math.PI) / n), 150 - 130 * Math.cos((k * 2 * Math.PI) / n)];
    const [x1, y1] = pt(i), [x2, y2] = pt(i + 1);
    return svg('path', { d: `M150 150 L${x1} ${y1} A130 130 0 0 1 ${x2} ${y2} Z` });
  };
  const toggle = (i) => { on.has(i) ? on.delete(i) : on.add(i); draw(); };
  const draw = () => {
    pic.replaceChildren();
    for (let i = 0; i < n; i++) {
      const s = slice(i), sel = on.has(i);
      for (const [k, v] of Object.entries({ fill: sel ? 'var(--accent, #f97316)' : 'var(--card)', stroke: 'var(--primary)', 'stroke-width': 4, 'stroke-linejoin': 'round',
        tabindex: 0, role: 'checkbox', 'aria-checked': sel, 'aria-label': t('lab.fractions.part', { i: i + 1 }), style: 'cursor:pointer' })) s.setAttribute(k, v);
      s.onclick = () => toggle(i);
      s.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(i); } };
      pic.append(s);
    }
    q('#n').textContent = n;
    q('#frac').textContent = `${on.size}/${n}`;
    q('#frac').setAttribute('aria-label', t('lab.fractions.shown', { a: on.size, b: n }));
    el.querySelectorAll('[data-shape]').forEach((b) => { const o = b.dataset.shape === shape; b.classList.toggle('on', o); b.setAttribute('aria-checked', o); });
  };
  const resize = (d) => { n = Math.max(2, Math.min(12, n + d)); [...on].filter((i) => i >= n).forEach((i) => on.delete(i)); draw(); };
  q('#less').onclick = () => resize(-1);
  q('#more').onclick = () => resize(1);
  el.querySelectorAll('[data-shape]').forEach((b) => (b.onclick = () => { shape = b.dataset.shape; draw(); }));
  q('#ask').onclick = () => {
    const b = 2 + Math.floor(Math.random() * 11);
    goal = { a: 1 + Math.floor(Math.random() * (b - 1)), b };
    q('#check').hidden = false;
    q('#say').textContent = t('lab.fractions.make', goal);
  };
  q('#check').onclick = () => {
    if (!goal) return;
    const x = on.size, y = n;
    q('#say').textContent = !fractionsEqual(x, y, goal.a, goal.b) ? t('lab.fractions.again', { x, y, ...goal })
      : y === goal.b ? t('lab.fractions.right', goal) : t('lab.fractions.same', { x, y, ...goal });
  };
  draw();
}
