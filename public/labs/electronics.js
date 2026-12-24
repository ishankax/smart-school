// Electronics workbench: build circuits from parts on a grid, read the meters, and follow guided experiments.
// The circuit is solved by electronics/logic.js on every change; nothing animates when nothing changes.
import { fmt, nums } from './index.js';
import { solve, goalMet, litBySwitch, meters, sourceInfo, EXPERIMENTS } from './electronics/logic.js';
import { board } from './electronics/board.js';
import { picker, ohmPanel } from './electronics/experiments.js';
// Own stylesheet, so the lab needs no edits to style.css.
if (typeof document !== 'undefined' && !document.querySelector('link[data-electronics]')) {
  document.head.insertAdjacentHTML('beforeend', '<link rel="stylesheet" href="/labs/electronics/electronics.css" data-electronics>');
}
// The tool picked when an experiment opens: the part its worksheet asks for first.
const TOOL = { switch: 'switch', ohm: 'cell', led: 'led', short: 'bulb' };
export default function electronics(el, { t }) {
  const T = (k, v) => t(`lab.electronics.${k}`, v);
  el.innerHTML = `<div class="lab-row el-exps" id="el-exps" role="group" aria-label="${T('experiments')}"></div>
    <p class="soft" id="el-how"></p><p class="lab-goal" id="goal" aria-live="polite"></p>
    <div id="el-board"></div><div class="lab-nums" id="nums" aria-live="polite"></div>
    <div class="lab-say" id="say" aria-live="polite"></div><div id="el-ohm" hidden></div>`;
  const q = (s) => el.querySelector(s);
  let exp = 'light', parts = [], st = {};
  const B = board(q('#el-board'), { t, get: () => parts, set: (p) => { parts = p; update(); } });
  const rows = ohmPanel(q('#el-ohm'), { t, onRecord: () => record() });
  const say = (lines, warn) => {
    q('#say').classList.toggle('el-warn', Boolean(warn));
    q('#say').replaceChildren(...lines.map((s, i) => Object.assign(document.createElement(i === 0 && warn ? 'b' : 'span'), { textContent: `${s} ` })));
  };
  let res = solve(parts);
  function update(note) {
    res = solve(parts);
    if (litBySwitch(parts, res)) st.litOnce = true;
    B.draw(parts, res);
    const src = sourceInfo(parts, res), m = meters(parts, res);
    nums(el, [
      ...(src ? [[T('total'), `${fmt(src.I, 3)} A`]] : []),
      ...m.map((x) => [`${T(`part.${x.kind}`)} ${x.n}`, x.kind === 'ammeter' ? `${fmt(x.value, 3)} A` : `${fmt(x.value)} V`]),
      ...(src && src.R !== null ? [[T('rTotal'), `${fmt(src.R, 1)} Ω`]] : []),
    ]);
    const warn = [];
    if (res.shorted) warn.push(T('warn.short'), T('safe.short'));
    if (res.ledBurnt.some(Boolean)) warn.push(T('warn.burnt'), T('safe.burnt'));
    if (warn.length) say([...warn, T('safe.mains')], true);
    else say(note ? [note] : [], false);
    const met = goalMet(exp, res, parts, st);
    q('#goal').textContent = `${T(`exp.${exp}.goal`)}${met ? ` ✓ ${t('lab.goalMet')}` : ''}`;
    q('#goal').classList.toggle('met', met);
  }
  function record() {
    const m = meters(parts, res), a = m.find((x) => x.kind === 'ammeter'), v = m.find((x) => x.kind === 'voltmeter');
    const r = parts.find((p) => p.kind === 'resistor')?.r;
    if (!a || !v || !r) return update(T('needMeters'));
    let note = '';
    if (st.rows.length && st.rows[0].r !== r) { st.rows = []; note = T('ohm.reset'); }
    st.rows = [...st.rows, { V: v.value, I: a.value, r }].slice(-8);
    rows(st.rows);
    update(note);
  }
  const show = picker(q('#el-exps'), { t, onPick: (id) => load(id) });
  function load(id) {
    exp = id; st = { litOnce: false, rows: [] };
    parts = EXPERIMENTS.find((e) => e.id === id).parts.map((p) => ({ ...p }));
    q('#el-how').textContent = T(`exp.${id}.how`);
    q('#el-ohm').hidden = id !== 'ohm';
    if (id === 'ohm') rows(st.rows);
    B.pick(TOOL[id] || 'wire');
    show(id);
    update();
  }
  load(exp);
}
