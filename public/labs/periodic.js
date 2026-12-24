// The first 20 elements: colour the table by electronegativity, first ionisation energy or atomic radius and find the trends.
import { fmt, goal, nums } from './index.js';
import { ELEMENTS, place } from './logic.js';

const PROPS = [['en', ''], ['ie', ' kJ/mol'], ['r', ' pm']];

export default function periodic(el, { t }) {
  let prop = 'ie', picked = null;
  el.innerHTML = `<div class="lab-row">${PROPS.map(([k]) => `<button class="btn small ghost" data-p="${k}">${t(`lab.periodic.${k}`)}</button>`).join('')}</div>
    <div id="grid" style="display:grid;grid-template-columns:repeat(8,1fr);gap:4px;max-width:520px"></div>
    <div class="lab-nums" id="nums" aria-live="polite"></div><p class="lab-goal" id="goal"></p>`;
  const draw = () => {
    const vals = ELEMENTS.map((e) => e[prop]).filter((v) => v !== null), lo = Math.min(...vals), hi = Math.max(...vals);
    el.querySelectorAll('[data-p]').forEach((b) => b.classList.toggle('on', b.dataset.p === prop));
    el.querySelector('#grid').innerHTML = ELEMENTS.map((e) => {
      const { period, group } = place(e.z), v = e[prop];
      const bg = v === null ? 'var(--muted)' : `hsl(${220 - ((v - lo) / (hi - lo)) * 220} 70% ${picked === e ? 45 : 60}%)`;
      return `<button class="btn small" data-z="${e.z}" style="grid-row:${period};grid-column:${group};background:${bg};color:#111;min-height:52px;padding:2px;flex-direction:column;${picked === e ? 'outline:3px solid var(--ink)' : ''}"
        aria-label="${t(`lab.el.${e.sym}`)}"><small>${e.z}</small><b>${e.sym}</b></button>`;
    }).join('');
    el.querySelectorAll('[data-z]').forEach((b) => (b.onclick = () => { picked = ELEMENTS[b.dataset.z - 1]; draw(); }));
    const e = picked;
    nums(el, e ? [[t('lab.atom.element'), `${t(`lab.el.${e.sym}`)} (${e.sym})`], ...PROPS.map(([k, unit]) => [t(`lab.periodic.${k}`), e[k] === null ? '-' : fmt(e[k]) + unit])]
      : [[t('lab.periodic.tap'), '']]);
    goal(el, t, 'periodic', picked?.sym === 'He');
  };
  el.querySelectorAll('[data-p]').forEach((b) => (b.onclick = () => { prop = b.dataset.p; draw(); }));
  draw();
}
