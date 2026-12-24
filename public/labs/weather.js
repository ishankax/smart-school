// Rain in Sri Lanka: a bar for each month's rain in Colombo, coloured by monsoon season; pick a month to learn more.
import { svg, goal, nums } from './index.js';
import { RAIN, season } from './logic.js';

const COL = { ne: '#60a5fa', im1: '#a78bfa', sw: '#0e7c86', im2: '#f97316' };

export default function weather(el, { t }) {
  let m = 5;
  const seen = new Set();
  el.innerHTML = `<div class="lab-svg" id="pic"></div><div class="lab-nums" id="nums" aria-live="polite"></div>
    <p class="small">${Object.keys(COL).map((k) => `<span style="display:inline-block;width:12px;height:12px;background:${COL[k]};border-radius:3px"></span> ${t(`lab.weather.${k}`)}`).join(' &nbsp; ')}</p>
    <p class="lab-goal" id="goal"></p>`;
  const pic = svg('svg', { viewBox: '0 0 340 200', role: 'img', 'aria-label': t('lab.weather.name') });
  el.querySelector('#pic').append(pic);
  const draw = () => {
    pic.replaceChildren();
    RAIN.forEach((r, i) => {
      const h = r * 0.4, x = 10 + i * 27;
      const bar = svg('rect', { x, y: 175 - h, width: 22, height: h, fill: COL[season(i + 1)], opacity: i + 1 === m ? 1 : 0.55, style: 'cursor:pointer', stroke: i + 1 === m ? 'currentColor' : 'none', 'stroke-width': 2 });
      bar.onclick = () => { m = i + 1; draw(); };
      const lb = svg('text', { x: x + 11, y: 192, 'text-anchor': 'middle', 'font-size': 10, fill: 'currentColor' }); lb.textContent = i + 1;
      pic.append(bar, lb);
    });
    pic.append(svg('line', { x1: 5, y1: 175, x2: 335, y2: 175, stroke: 'currentColor' }));
    const s = season(m);
    seen.add(s);
    nums(el, [[t('lab.weather.month'), t(`lab.weather.m${m}`)], [t('lab.weather.rain'), `${RAIN[m - 1]} mm`], [t('lab.weather.season'), t(`lab.weather.${s}`)]]);
    goal(el, t, 'weather', seen.size === 4);
  };
  draw();
}
