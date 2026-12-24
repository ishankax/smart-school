// Statistics: edit a list of marks and watch the mean, median, mode, range and standard deviation, with a dot plot.
import { svg, fmt, goal, nums } from './index.js';
import { describe } from './logic.js';

export default function stats(el, { t }) {
  el.innerHTML = `<label>${t('lab.stats.data')}<input id="data" inputmode="decimal" value="45, 52, 60, 60, 61, 68, 70, 75, 81, 92"></label>
    <div class="lab-svg" id="pic"></div>
    <div class="lab-nums" id="nums" aria-live="polite"></div><p class="lab-goal" id="goal"></p>`;
  const pic = svg('svg', { viewBox: '0 0 400 130', role: 'img', 'aria-label': t('lab.stats.name') });
  const g = svg('g');
  pic.append(g);
  el.querySelector('#pic').append(pic);
  const draw = () => {
    const xs = el.querySelector('#data').value.split(/[\s,;]+/).filter(Boolean).map(Number).filter((x) => Number.isFinite(x) && x >= 0 && x <= 100); // marks out of 100
    g.replaceChildren(svg('line', { x1: 10, x2: 390, y1: 100, y2: 100, stroke: 'currentColor' }));
    for (let m = 0; m <= 100; m += 10) { const tx = svg('text', { x: 10 + m * 3.8, y: 118, 'text-anchor': 'middle', 'font-size': 10 }); tx.textContent = m; g.append(tx); }
    if (!xs.length) { nums(el, [[t('lab.stats.empty'), '']]); goal(el, t, 'stats', false); return; }
    const d = describe(xs), seen = {};
    for (const x of xs) { seen[x] = (seen[x] || 0) + 1; g.append(svg('circle', { cx: 10 + x * 3.8, cy: 100 - seen[x] * 12, r: 5, fill: 'var(--primary)' })); }
    for (const [v, col] of [[d.mean, '#dc2626'], [d.median, '#2563eb']]) g.append(svg('line', { x1: 10 + v * 3.8, x2: 10 + v * 3.8, y1: 20, y2: 100, stroke: col, 'stroke-width': 2, 'stroke-dasharray': '4 3' }));
    nums(el, [[t('lab.stats.n'), d.n], [t('lab.stats.mean'), fmt(d.mean)], [t('lab.stats.median'), fmt(d.median)],
      [t('lab.stats.mode'), d.mode.length ? d.mode.join(', ') : t('lab.stats.noMode')], [t('lab.stats.range'), fmt(d.range)], [t('lab.stats.sd'), fmt(d.sd)]]);
    goal(el, t, 'stats', d.n >= 5 && d.mean - d.median >= 10);
  };
  el.querySelector('#data').oninput = draw;
  draw();
}
