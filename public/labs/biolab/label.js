// Label the specimen: the slide in focus with numbered callouts (the same look as label tasks); number by number
// the child taps the right name. Calls onDone(wrongTaps) when every part is named.
import { calloutSpots, matchRights, shuffle } from '../../activities/logic.js';
import { SLIDES, fov } from './logic.js';
import { field } from './slides.js';

if (typeof document !== 'undefined' && !document.querySelector('link[data-hands]')) {
  document.head.insertAdjacentHTML('beforeend', '<link rel="stylesheet" href="/activities/hands.css" data-hands>');
}
const K400 = 190 / (fov(400) * 1000);
// Cheek cells, blood cells and the stoma are small at 400x, so they are labelled on a close-up drawing.
const SCALE = { onion: K400, leaf: K400 * 1.2, cheek: 1.2, blood: 3.2 };

export function label(box, { t, slide, onDone }) {
  const L = (k) => t(`lab.biolab.${k}`);
  const parts = SLIDES[slide].parts, pairs = parts.map((p) => [p, L(`p.${p}`)]);
  const { texts, want } = matchRights(pairs), opts = shuffle(texts.map((s, i) => [i, s]));
  const f = field(slide, SCALE[slide], `bl-${slide}`), spots = calloutSpots(parts.map((p) => f.parts[p]));
  let k = 0, wrong = 0;
  box.innerHTML = `<div class="hand-fig bio-fig"></div>${SCALE[slide] === K400 ? '' : `<p class="small soft">${L('closeup')}</p>`}
    <p class="lab-say bio-ask" aria-live="polite"></p><div class="lab-row bio-names"></div><p class="small bio-wrong" aria-live="polite"></p>`;
  const fig = box.querySelector('.bio-fig');
  const draw = () => {
    fig.innerHTML = `<svg viewBox="-24 0 248 200" role="img" aria-label="${L(`slide.${slide}`)}"><defs>${f.defs}<clipPath id="bl-clip"><circle cx="100" cy="100" r="95"/></clipPath></defs>
      <g clip-path="url(#bl-clip)">${f.body}</g><circle cx="100" cy="100" r="95" fill="none" stroke="#1f2937" stroke-width="2"/>${parts.map((p, i) => {
      const [ax, ay] = f.parts[p], [cx, cy] = spots[i], cls = i < k ? 'done' : i === k ? 'now' : '';
      return `<g class="hand-dot ${cls}"><path d="M${cx} ${cy}L${ax} ${ay}"/><circle class="tip" cx="${ax}" cy="${ay}" r="2.5"/>
        <circle cx="${cx}" cy="${cy}" r="10"/><text x="${cx}" y="${cy + 4}" text-anchor="middle">${i + 1}</text></g>`;
    }).join('')}</svg><ol class="hand-names">${pairs.map(([, name], i) => `<li class="${i < k ? 'done' : ''}">${i < k ? name : '?'}</li>`).join('')}</ol>`;
    box.querySelector('.bio-ask').textContent = k < parts.length ? t('lab.biolab.label.tap', { n: k + 1 }) : L('label.done');
    box.querySelector('.bio-wrong').textContent = t('lab.biolab.label.wrong', { n: wrong });
  };
  const names = box.querySelector('.bio-names');
  names.innerHTML = opts.map(([i, s]) => `<button type="button" class="btn small ghost" data-i="${i}">${s}</button>`).join('');
  names.querySelectorAll('button').forEach((b) => (b.onclick = () => {
    if (k >= parts.length) return;
    if (Number(b.dataset.i) !== want[k]) {
      wrong++;
      b.classList.remove('no'); void b.offsetWidth; b.classList.add('no');
      return draw();
    }
    b.classList.remove('no');
    if (++k >= parts.length) onDone(wrong);
    draw();
  }));
  draw();
}
