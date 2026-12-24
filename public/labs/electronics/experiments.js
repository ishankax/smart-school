// Guided experiments of the electronics workbench: the picker row, and the Ohm's law table with its V-I graph.
import { svg, axes, fmt } from '../index.js';
import { EXPERIMENTS, slopeR } from './logic.js';
// A row of experiment buttons with aria-pressed; onPick(id) loads that experiment's starting board.
export function picker(host, { t, onPick }) {
  host.innerHTML = EXPERIMENTS.map(({ id }) =>
    `<button type="button" class="btn small ghost" data-exp="${id}" aria-pressed="false">${t(`lab.electronics.exp.${id}.name`)}</button>`).join('');
  const show = (id) => host.querySelectorAll('[data-exp]').forEach((b) => {
    b.classList.toggle('on', b.dataset.exp === id); b.setAttribute('aria-pressed', b.dataset.exp === id);
  });
  host.querySelectorAll('[data-exp]').forEach((b) => (b.onclick = () => { show(b.dataset.exp); onPick(b.dataset.exp); }));
  return show;
}
// Ohm's law panel: a Record button, a small table of V and I, and the V-I graph whose slope is R.
export function ohmPanel(host, { t, onRecord }) {
  const T = (k, v) => t(`lab.electronics.${k}`, v);
  host.innerHTML = `<div class="lab-row"><button type="button" class="btn accent" id="el-rec">${T('record')}</button></div>
    <table class="el-table"><thead><tr><th>#</th><th>${T('ohm.v')}</th><th>${T('ohm.i')}</th><th>${T('ohm.r')}</th></tr></thead><tbody></tbody></table>
    <div class="lab-svg narrow" id="el-graph"></div><p class="lab-nums" id="el-slope"></p>`;
  host.querySelector('#el-rec').onclick = onRecord;
  const W = 250, H = 150, pic = svg('svg', { viewBox: '0 0 300 190', role: 'img', 'aria-label': T('ohm.graph') });
  host.querySelector('#el-graph').append(pic);
  const text = (x, y, s, anchor = 'middle') => {
    const tx = svg('text', { x, y, 'text-anchor': anchor, 'font-size': 12, fill: 'currentColor' }); tx.textContent = s; return tx;
  };
  return (rows) => {
    host.querySelector('tbody').innerHTML = rows.map((r, i) =>
      `<tr><td>${i + 1}</td><td>${fmt(r.V)}</td><td>${fmt(r.I, 3)}</td><td>${r.I > 0 ? fmt(r.V / r.I, 1) : '∞'}</td></tr>`).join('');
    const Imax = Math.max(0.001, ...rows.map((r) => r.I)) * 1.25, Vmax = Math.max(0.5, ...rows.map((r) => r.V)) * 1.25;
    const { g, X, Y } = axes(W, H, [0, 1], [0, 1], 0.25), R = slopeR(rows);
    const plot = svg('g', { transform: 'translate(40 12)' });
    plot.append(g, ...rows.map((r) => svg('circle', { cx: X(r.I / Imax), cy: Y(r.V / Vmax), r: 5, fill: 'var(--primary)' })));
    if (Number.isFinite(R) && R > 0) {
      const k = (R * Imax) / Vmax, x1 = Math.min(1, 1 / k);
      plot.append(svg('line', { x1: X(0), y1: Y(0), x2: X(x1), y2: Y(k * x1), stroke: 'var(--accent)', 'stroke-width': 2.5 }));
    }
    pic.replaceChildren(plot, text(40 + W / 2, 184, T('ohm.i')), text(40 + W, 184, fmt(Imax, 3), 'end'), text(40, 184, '0'),
      text(4, 10, T('ohm.v'), 'start'), text(36, 22, fmt(Vmax, 1), 'end'));
    host.querySelector('#el-slope').textContent = rows.length >= 2 && Number.isFinite(R) ? T('ohm.slope', { r: fmt(R, 1) }) : '';
  };
}
