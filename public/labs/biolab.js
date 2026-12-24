// Biology lab: a virtual school microscope with four slides (onion, cheek cells, leaf section, blood smear), slide
// making, labelling the specimen and food tests for starch, reducing sugar, protein and fat. Five experiments, each
// with a "try this" goal. Everything is drawn in SVG and runs on the device.
import { goal } from './index.js';
import { EXPERIMENTS, SLIDES, rowsRight } from './biolab/logic.js';
import { microscope } from './biolab/microscope.js';
import { prep } from './biolab/prep.js';
import { label } from './biolab/label.js';
import { foodtests } from './biolab/foodtests.js';

if (typeof document !== 'undefined' && !document.querySelector('link[data-biolab]')) {
  document.head.insertAdjacentHTML('beforeend', '<link rel="stylesheet" href="/labs/biolab/biolab.css" data-biolab>');
}
const SAFE = { prep: ['bud', 'stain', 'wash'], food: ['bath', 'eat', 'wash'] };

export default function biolab(el, { t }) {
  const L = (k) => t(`lab.biolab.${k}`);
  const met = Object.fromEntries(EXPERIMENTS.map((e) => [e, false]));
  const scope = { slide: 'onion', obj: 4, coarse: 6, fine: 5, light: 85 };
  const path = { 4: false, 10: false, 40: false }, seen = new Set(), made = new Set(), labelled = new Set();
  const food = { food: null, test: null, heated: false, tested: new Set(), table: {} };
  let exp = 'use';
  el.classList.add('biolab');
  el.innerHTML = `<div class="lab-row bio-exps" role="group">${EXPERIMENTS.map((e) =>
      `<button type="button" class="btn small ghost" data-exp="${e}">${L(`exp.${e}`)}</button>`).join('')}</div>
    <p class="small soft bio-progress" aria-live="polite"></p><p class="bio-how"></p><p class="lab-goal" id="goal"></p><div class="bio-stage"></div>`;
  const stage = el.querySelector('.bio-stage');
  const show = () => {
    el.querySelectorAll('[data-exp]').forEach((b) => {
      const on = b.dataset.exp === exp;
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
      b.textContent = `${met[b.dataset.exp] ? '✓ ' : ''}${L(`exp.${b.dataset.exp}`)}`;
    });
    el.querySelector('.bio-progress').textContent = `${L('goal')} ${t('lab.biolab.done', { n: Object.values(met).filter(Boolean).length })}`;
    goal(el, t, `biolab.${exp}`, met[exp]);
  };
  const hit = (e) => { if (!met[e]) { met[e] = true; show(); } };
  const list = (box, items) => (box.innerHTML = items.map(([text, ok]) => `<li class="${ok ? 'done' : ''}">${ok ? '✓' : '○'} ${text}</li>`).join(''));
  const safety = (keys) => `<div class="bio-safe"><b>${L('safe.title')}</b><ul>${keys.map((k) => `<li>${L(`safe.${k}`)}</li>`).join('')}</ul></div>`;
  const EXP = {
    use() {
      scope.slide = 'onion';
      stage.innerHTML = '<ul class="bio-check"></ul><div class="bio-box"></div>';
      const check = stage.querySelector('.bio-check');
      const tick = () => list(check, [4, 10, 40].map((o) => [L(`path.${o}`), path[o]]));
      microscope(stage.querySelector('.bio-box'), { t, st: scope, slides: ['onion'], onChange: (s, { sharp }) => {
        if (s.slide === 'onion' && sharp) {
          if (s.obj === 4) path[4] = true;
          if (s.obj === 10 && path[4]) path[10] = true;
          if (s.obj === 40 && path[10]) { path[40] = true; hit('use'); }
        }
        tick();
      } });
    },
    prep() {
      stage.innerHTML = `<p class="small soft">${L('prep.readyMade')}</p><p class="small soft">${L('prep.pick')}</p>
        <div class="lab-row">${['onion', 'cheek'].map((s) => `<button type="button" class="btn small ghost" data-make="${s}">${made.has(s) ? '✓ ' : ''}${L(`slide.${s}`)}</button>`).join('')}</div>
        <div class="bio-box"></div><div class="bio-box2"></div>${safety(SAFE.prep)}`;
      const box = stage.querySelector('.bio-box'), box2 = stage.querySelector('.bio-box2');
      const start = (s) => {
        stage.querySelectorAll('[data-make]').forEach((b) => { const on = b.dataset.make === s; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
        box2.innerHTML = '';
        prep(box, { t, slide: s, onDone: () => {
          made.add(s);
          stage.querySelector(`[data-make="${s}"]`).textContent = `✓ ${L(`slide.${s}`)}`;
          if (made.size === 2) hit('prep');
          scope.slide = s; scope.obj = 4;
          microscope(box2, { t, st: scope, slides: [s] });
        } });
      };
      stage.querySelectorAll('[data-make]').forEach((b) => (b.onclick = () => start(b.dataset.make)));
      start(made.has('onion') && !made.has('cheek') ? 'cheek' : 'onion');
    },
    look() {
      stage.innerHTML = '<p class="bio-notice"></p><ul class="bio-check"></ul><div class="bio-box"></div>';
      const tick = (s) => {
        stage.querySelector('.bio-notice').textContent = `${L(`notice.${s}`)}${s === 'leaf' || s === 'blood' ? ` ${L('prep.ready')}` : ''}`;
        list(stage.querySelector('.bio-check'), Object.keys(SLIDES).map((x) => [L(`slide.${x}`), seen.has(x)]));
      };
      microscope(stage.querySelector('.bio-box'), { t, st: scope, onChange: (s, { sharp }) => {
        if (sharp && s.obj >= 10) { seen.add(s.slide); if (seen.size === 4) hit('look'); }
        tick(s.slide);
      } });
    },
    label() {
      stage.innerHTML = `<p class="small soft">${L('label.pick')}</p><div class="lab-row">${Object.keys(SLIDES).map((s) =>
        `<button type="button" class="btn small ghost" data-lab="${s}">${labelled.has(s) ? '✓ ' : ''}${L(`slide.${s}`)}</button>`).join('')}</div>
        <div class="bio-box"></div><div class="lab-row"><button type="button" class="btn small ghost bio-again" hidden>${L('label.again')}</button></div>`;
      const box = stage.querySelector('.bio-box'), again = stage.querySelector('.bio-again');
      const start = (s) => {
        stage.querySelectorAll('[data-lab]').forEach((b) => { const on = b.dataset.lab === s; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
        again.hidden = true;
        again.onclick = () => start(s);
        label(box, { t, slide: s, onDone: (wrong) => {
          again.hidden = false;
          if (wrong > 2) return;
          labelled.add(s);
          stage.querySelector(`[data-lab="${s}"]`).textContent = `✓ ${L(`slide.${s}`)}`;
          if (labelled.has('onion') && labelled.has('leaf')) hit('label');
        } });
      };
      stage.querySelectorAll('[data-lab]').forEach((b) => (b.onclick = () => start(b.dataset.lab)));
      start(labelled.has('onion') && !labelled.has('leaf') ? 'leaf' : 'onion');
    },
    food() {
      stage.innerHTML = `<div class="bio-box"></div>${safety(SAFE.food)}`;
      foodtests(stage.querySelector('.bio-box'), { t, st: food, onChange: (s) => {
        const rows = rowsRight(s.table);
        if (rows.length >= 4 && rows.includes('sucrose')) hit('food');
      } });
    },
  };
  const open = (e) => {
    exp = e;
    el.querySelector('.bio-how').textContent = L(`${e}.how`);
    show();
    EXP[e]();
  };
  el.querySelectorAll('[data-exp]').forEach((b) => (b.onclick = () => open(b.dataset.exp)));
  open('use');
}
