// Cell division step by step: mitosis makes 2 cells with the same chromosomes; meiosis makes 4 cells with half.
import { svg, goal, nums } from './index.js';
import { DIVISION } from './logic.js';

export default function division(el, { t }) {
  let kind = 'mitosis', i = 0, meiosisDone = false;
  el.innerHTML = `<div class="lab-row"><button class="btn small ghost" data-k="mitosis">${t('lab.division.mitosis')}</button><button class="btn small ghost" data-k="meiosis">${t('lab.division.meiosis')}</button></div>
    <div class="lab-svg" id="pic"></div>
    <div class="lab-row"><button class="btn ghost" id="back">${t('lab.division.back')}</button><button class="btn" id="next">${t('lab.division.next')}</button></div>
    <p class="lab-say" id="stage" aria-live="polite"></p><div class="lab-nums" id="nums"></div><p class="lab-goal" id="goal"></p>`;
  const pic = svg('svg', { viewBox: '0 0 400 160', role: 'img', 'aria-label': t('lab.division.name') });
  el.querySelector('#pic').append(pic);
  const draw = () => {
    const [stage, cells, chrom] = DIVISION[kind][i], lined = /metaphase/.test(stage), apart = /anaphase/.test(stage);
    pic.replaceChildren();
    const w = 400 / cells;
    for (let c = 0; c < cells; c++) {
      const cx = w * c + w / 2;
      pic.append(svg('ellipse', { cx, cy: 80, rx: Math.min(w / 2 - 6, apart ? 150 : 90), ry: 62, fill: '#fef9c3', stroke: '#ca8a04', 'stroke-width': 3 }));
      for (let k = 0; k < chrom; k++) {
        const col = k % 2 ? '#2563eb' : '#dc2626', row = (k - (chrom - 1) / 2) * 22;
        const x = lined ? cx : apart ? cx + (k % 2 ? 50 : -50) : cx + ((k * 37) % 50) - 25, y = lined ? 80 + row : apart ? 55 + (k >> 1) * 40 : 70 + ((k * 23) % 30); // anaphase: one column per pole
        pic.append(svg('rect', { x: x - 4, y: y - 12, width: 8, height: 24, rx: 4, fill: col, transform: lined ? `rotate(90 ${x} ${y})` : '' }));
      }
    }
    el.querySelectorAll('[data-k]').forEach((b) => b.classList.toggle('on', b.dataset.k === kind));
    el.querySelector('#back').disabled = i === 0;
    el.querySelector('#next').disabled = i === DIVISION[kind].length - 1;
    el.querySelector('#stage').textContent = `${i + 1}. ${t(`lab.division.${stage}`)}`;
    if (kind === 'meiosis' && i === DIVISION.meiosis.length - 1) meiosisDone = true;
    nums(el, [[t('lab.division.cells'), cells], [t('lab.division.chrom'), chrom]]);
    goal(el, t, 'division', meiosisDone);
  };
  el.querySelectorAll('[data-k]').forEach((b) => (b.onclick = () => { kind = b.dataset.k; i = 0; draw(); }));
  el.querySelector('#back').onclick = () => { i--; draw(); };
  el.querySelector('#next').onclick = () => { i++; draw(); };
  draw();
}
