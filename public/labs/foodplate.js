// A healthy plate: tap foods to put them on the plate; a good meal has energy food, body-building food and
// protective food (vegetables and fruit). Photos come from the picture sets.
import { svg, goal } from './index.js';
import { FOOD, balanced } from './logic.js';
import { loadPics } from '../activities/index.js';
import { PICS } from '../ui.js';

const GCOL = ['#f59e0b', '#ef4444', '#22c55e'];

export default async function foodplate(el, { t, lang }) {
  const pics = await loadPics();
  const pic = (k) => pics.find((p) => p.k === k);
  const plate = [];
  const keys = Object.keys(FOOD).filter(pic);
  el.innerHTML = `<div class="lab-svg narrow" id="plate"></div><div class="lab-nums" id="nums" aria-live="polite"></div>
    <div class="lab-row" id="foods"></div><div class="lab-row"><button class="btn ghost" id="clear">${t('lab.foodplate.clear')}</button></div>
    <p class="small">${[0, 1, 2].map((g) => `<span style="display:inline-block;width:12px;height:12px;background:${GCOL[g]};border-radius:50%"></span> ${t(`lab.foodplate.g${g}`)}`).join(' &nbsp; ')}</p>
    <p class="lab-goal" id="goal"></p>`;
  const name = (k) => pic(k)?.[lang] || pic(k)?.en || k;
  el.querySelector('#foods').innerHTML = keys.map((k) => `<button class="btn small ghost act-opt" data-k="${k}"><img class="act-pic" src="${PICS}${pic(k).img.slice(5)}" alt="" loading="lazy" style="width:52px;height:52px"><span>${name(k)}</span></button>`).join('');
  const s = svg('svg', { viewBox: '0 0 220 220', role: 'img', 'aria-label': t('lab.foodplate.name') });
  el.querySelector('#plate').append(s);
  const draw = () => {
    s.replaceChildren(svg('circle', { cx: 110, cy: 110, r: 100, fill: '#fff', stroke: '#d1d5db', 'stroke-width': 6 }));
    plate.forEach((k, i) => {
      const a = (i / Math.max(plate.length, 1)) * 2 * Math.PI, x = 110 + 55 * Math.cos(a) - 25, y = 110 + 55 * Math.sin(a) - 25;
      s.append(svg('circle', { cx: x + 25, cy: y + 25, r: 28, fill: GCOL[FOOD[k]] }));
      const im = svg('image', { href: `${PICS}${pic(k).img.slice(5)}`, x, y, width: 50, height: 50, preserveAspectRatio: 'xMidYMid slice' });
      s.append(im);
    });
    const have = [0, 1, 2].map((g) => plate.filter((k) => FOOD[k] === g).length);
    el.querySelector('#nums').innerHTML = [0, 1, 2].map((g) => `<span>${t(`lab.foodplate.g${g}`)}: <b>${have[g] ? '✓' : t('lab.foodplate.need')}</b></span>`).join('');
    goal(el, t, 'foodplate', balanced(plate));
  };
  el.querySelectorAll('[data-k]').forEach((b) => (b.onclick = () => {
    const k = b.dataset.k, i = plate.indexOf(k);
    if (i >= 0) plate.splice(i, 1); else if (plate.length < 6) plate.push(k);
    b.classList.toggle('on', plate.includes(k)); draw();
  }));
  el.querySelector('#clear').onclick = () => { plate.length = 0; el.querySelectorAll('[data-k]').forEach((b) => b.classList.remove('on')); draw(); };
  draw();
}
