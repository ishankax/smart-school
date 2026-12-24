// Make a slide: tap the preparation steps in the right order (a wrong tap shakes, like the order task). The glass
// slide drawing fills in step by step. Calls onDone(slide) when the slide is ready.
import { shuffle } from '../../activities/logic.js';
import { PREP, prepNext } from './logic.js';

// What each finished step adds to the drawing (200 x 90 box).
const LAYER = {
  peel: '<path d="M150 22q12-8 26 2l-6 14q-10-6-20-2z" fill="#f5e6c4" stroke="#b08a4a"/>',
  water: '<ellipse cx="100" cy="45" rx="26" ry="14" fill="#bfdbfe" opacity=".8"/><rect x="82" y="36" width="36" height="18" rx="3" fill="#f5e6c4" opacity=".9"/>',
  iodine: '<ellipse cx="100" cy="45" rx="27" ry="15" fill="#c58b2a" opacity=".55"/>',
  scrape: '<path d="M150 14l34 26" stroke="#e2e8f0" stroke-width="4" stroke-linecap="round"/><circle cx="184" cy="40" r="5" fill="#fff" stroke="#94a3b8"/>',
  smear: '<ellipse cx="100" cy="45" rx="24" ry="10" fill="#f1f5f9" stroke="#cbd5e1" stroke-dasharray="2 2"/>',
  blue: '<ellipse cx="100" cy="45" rx="26" ry="13" fill="#2563eb" opacity=".45"/>',
  cover: '<rect x="70" y="18" width="60" height="54" fill="#e0f2fe" opacity=".55" stroke="#0369a1" stroke-width="1.2"/>',
  blot: '<rect x="134" y="20" width="14" height="50" fill="#fff" stroke="#94a3b8"/>',
};
export function prep(box, { t, slide, onDone }) {
  const L = (k) => t(`lab.biolab.${k}`);
  const steps = PREP[slide], order = shuffle(steps);
  let done = 0;
  box.innerHTML = `<div class="lab-svg narrow"><svg viewBox="0 0 200 90" role="img" aria-label="${L('prep.slide')}" class="bio-glass"></svg></div>
    <p class="lab-say" aria-live="polite"></p><div class="lab-row bio-steps"></div><ol class="bio-done"></ol>`;
  const pic = box.querySelector('.bio-glass'), say = box.querySelector('.lab-say');
  const draw = () => {
    // The blot step soaks up the liquid that ran out from under the cover slip.
    const spill = steps.includes('blot') && done >= steps.indexOf('cover') + 1 && done < steps.length;
    pic.innerHTML = `<rect x="6" y="14" width="188" height="62" rx="3" fill="#f0f9ff" stroke="#7dd3fc" stroke-width="2"/>
      ${steps.slice(0, done).map((s) => LAYER[s]).join('')}${spill ? '<path d="M130 40q8 4 2 12" fill="none" stroke="#c58b2a" stroke-width="3" opacity=".6"/>' : ''}`;
    box.querySelector('.bio-done').innerHTML = steps.slice(0, done).map((s) => `<li>${L(`prep.${s}`)}</li>`).join('');
    say.textContent = done < steps.length ? L('prep.tap') : L('prep.made');
  };
  const row = box.querySelector('.bio-steps');
  row.innerHTML = order.map((s) => `<button type="button" class="btn small ghost" data-s="${s}">${L(`prep.${s}`)}</button>`).join('');
  row.querySelectorAll('button').forEach((b) => (b.onclick = () => {
    if (!prepNext(slide, done, b.dataset.s)) {
      b.classList.remove('no'); void b.offsetWidth; b.classList.add('no');
      return;
    }
    b.classList.remove('no'); b.classList.add('ok'); b.disabled = true;
    if (++done === steps.length) onDone(slide);
    draw();
  }));
  draw();
}
