// Arrays: rows and columns of dots show multiplication (3 rows of 4 = 3 × 4 = 12) and division back.
import { svg, range, bindRanges, goal, nums } from './index.js';
import { factorPairs } from './logic.js';

export default function arrays(el, { t }) {
  const seen = new Set();
  el.innerHTML = `<div class="lab-row">${range('r', t('lab.arrays.rows'), 1, 10, 1, 3)}${range('c', t('lab.arrays.cols'), 1, 10, 1, 4)}</div>
    <div class="lab-svg narrow" id="pic"></div><div class="lab-nums" id="nums" aria-live="polite"></div><p class="lab-goal" id="goal"></p>`;
  const pic = svg('svg', { viewBox: '0 0 220 220', role: 'img', 'aria-label': t('lab.arrays.name') });
  el.querySelector('#pic').append(pic);
  const get = bindRanges(el, ['r', 'c'], () => draw());
  const draw = () => {
    const { r, c } = get();
    el.querySelector('#r-v').textContent = r; el.querySelector('#c-v').textContent = c;
    pic.replaceChildren();
    for (let i = 0; i < r; i++) for (let j = 0; j < c; j++) {
      pic.append(svg('circle', { cx: 15 + j * 21, cy: 15 + i * 21, r: 8, fill: i % 2 ? '#f97316' : '#0e7c86' }));
    }
    nums(el, [[t('lab.arrays.times'), `${r} × ${c} = ${r * c}`], [t('lab.arrays.share'), `${r * c} ÷ ${r} = ${c}`]]);
    if (r * c === 12) seen.add(`${r}x${c}`);
    goal(el, t, 'arrays', seen.size === factorPairs(12).filter((p) => Math.max(...p) <= 10).length);
  };
  draw();
}
