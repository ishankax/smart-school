// Algorithms: write a list of steps (forward, turn left, turn right) to take the robot to the star without hitting a wall.
import { svg, goal, nums } from './index.js';
import { runRobot } from './logic.js';

const START = { x: 0, y: 4, dir: 0 }, STAR = [4, 0], WALLS = [[1, 3], [1, 2], [3, 1], [3, 2], [2, 4]], C = 56;

export default function algorithm(el, { t }) {
  const prog = [];
  el.innerHTML = `<div class="lab-svg narrow" id="pic"></div>
    <div class="lab-row">${['F', 'L', 'R'].map((c) => `<button class="btn" data-c="${c}">${t(`lab.algorithm.${c}`)}</button>`).join('')}
      <button class="btn ghost" id="undo">${t('lab.balance.undo')}</button><button class="btn ghost" id="clear">${t('lab.probability.clear')}</button></div>
    <p class="lab-say" id="prog"></p><div class="lab-nums" id="nums" aria-live="polite"></div><p class="lab-goal" id="goal"></p>`;
  const pic = svg('svg', { viewBox: `0 0 ${5 * C} ${5 * C}`, role: 'img', 'aria-label': t('lab.algorithm.name') });
  for (let i = 0; i < 25; i++) pic.append(svg('rect', { x: (i % 5) * C, y: Math.floor(i / 5) * C, width: C, height: C, fill: 'var(--card)', stroke: 'var(--line)' }));
  WALLS.forEach(([x, y]) => pic.append(svg('rect', { x: x * C + 4, y: y * C + 4, width: C - 8, height: C - 8, rx: 6, fill: '#6b7280' })));
  const star = svg('text', { x: STAR[0] * C + C / 2, y: STAR[1] * C + C / 2 + 12, 'text-anchor': 'middle', 'font-size': 34 }); star.textContent = '★';
  const bot = svg('path', { d: `M-16 -14 L18 0 L-16 14 Z`, fill: 'var(--primary)' });
  pic.append(star, bot);
  el.querySelector('#pic').append(pic);
  const draw = () => {
    const r = runRobot(prog, START, WALLS);
    bot.setAttribute('transform', `translate(${r.x * C + C / 2} ${r.y * C + C / 2}) rotate(${-90 * r.dir})`);
    el.querySelector('#prog').textContent = prog.length ? prog.map((c) => t(`lab.algorithm.${c}`)).join(' → ') : t('lab.algorithm.empty');
    const won = !r.crashed && r.x === STAR[0] && r.y === STAR[1];
    nums(el, [[t('lab.algorithm.steps'), prog.length], [t('lab.algorithm.state'), t(r.crashed ? 'lab.algorithm.crash' : won ? 'lab.algorithm.there' : 'lab.algorithm.going')]]);
    goal(el, t, 'algorithm', won && prog.length <= 14);
  };
  el.querySelectorAll('[data-c]').forEach((b) => (b.onclick = () => { if (prog.length < 40) prog.push(b.dataset.c); draw(); }));
  el.querySelector('#undo').onclick = () => { prog.pop(); draw(); };
  el.querySelector('#clear').onclick = () => { prog.length = 0; draw(); };
  draw();
}
