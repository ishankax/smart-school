// Feelings: read a face, or a little story, and name the feeling. Each feeling shows one thing that can help.
import { svg, goal } from './index.js';
import { shuffle, mark } from './picks.js';

// Feeling -> [mouth path, brow tilt, eye size]. Stories: lab.feelings.s.<n> -> answer.
const FACE = { happy: ['M70 120 Q100 145 130 120', 0, 7], sad: ['M70 135 Q100 112 130 135', -10, 7], angry: ['M72 130 H128', 12, 6],
  scared: ['M82 128 Q100 112 118 128 Q100 140 82 128', -14, 10], surprised: ['M100 118 m-10 0 a10 12 0 1 0 20 0 a10 12 0 1 0 -20 0', -16, 10], calm: ['M78 124 Q100 134 122 124', 0, 3] };
const STORY = { 1: 'happy', 2: 'sad', 3: 'angry', 4: 'scared', 5: 'surprised', 6: 'happy', 7: 'sad', 8: 'calm' };

export default function feelings(el, { t }) {
  let right = 0, round = 0, want = 'happy';
  el.innerHTML = `<div class="lab-svg narrow" id="pic"></div><p class="lab-big" id="ask" aria-live="polite"></p>
    <div class="lab-row" id="opts" style="justify-content:center"></div><p class="lab-say" id="say" aria-live="polite"></p><p class="lab-goal" id="goal"></p>`;
  const pic = svg('svg', { viewBox: '0 0 200 200', role: 'img', 'aria-label': t('lab.feelings.face') });
  el.querySelector('#pic').append(pic);
  const face = (f) => {
    const [mouth, tilt, eye] = FACE[f];
    pic.replaceChildren(svg('circle', { cx: 100, cy: 100, r: 80, fill: '#fcd34d', stroke: '#b45309', 'stroke-width': 3 }),
      svg('circle', { cx: 72, cy: 85, r: eye, fill: '#1f2937' }), svg('circle', { cx: 128, cy: 85, r: eye, fill: '#1f2937' }),
      svg('path', { d: `M58 ${66 - tilt / 2} L86 ${66 + tilt / 2} M142 ${66 - tilt / 2} L114 ${66 + tilt / 2}`, stroke: '#1f2937', 'stroke-width': 4, 'stroke-linecap': 'round' }),
      svg('path', { d: mouth, fill: f === 'surprised' || f === 'scared' ? '#7f1d1d' : 'none', stroke: '#7f1d1d', 'stroke-width': 4, 'stroke-linecap': 'round' }));
  };
  const fresh = () => {
    round++;
    el.querySelector('#say').textContent = '';
    if (round % 2) { want = shuffle(Object.keys(FACE))[0]; face(want); el.querySelector('#ask').textContent = t('lab.feelings.ask'); }
    else { const n = 1 + Math.floor(Math.random() * 8); want = STORY[n]; pic.replaceChildren(); el.querySelector('#ask').textContent = t(`lab.feelings.s.${n}`); }
    el.querySelector('#opts').innerHTML = Object.keys(FACE).map((f) => `<button class="btn ghost" data-f="${f}">${t(`lab.feelings.${f}`)}</button>`).join('');
    el.querySelectorAll('[data-f]').forEach((b) => (b.onclick = () => {
      const ok = b.dataset.f === want;
      mark(b, ok);
      el.querySelector('#say').textContent = ok ? `${t('lab.feelings.yes')} ${t(`lab.feelings.help.${want}`)}` : t('lab.feelings.no');
      if (ok) { face(want); right++; goal(el, t, 'feelings', right >= 6); setTimeout(fresh, 2200); }
    }));
  };
  goal(el, t, 'feelings', false);
  fresh();
}
