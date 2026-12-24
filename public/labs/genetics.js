// One gene, two parents: a Punnett square for pea plant height (T tall is dominant over t short).
import { goal, nums } from './index.js';
import { cross } from './logic.js';

const G = ['AA', 'Aa', 'aa'], show = (g) => g.replace(/A/g, 'T').replace(/a/g, 't');

export default function genetics(el, { t }) {
  let p1 = 'Aa', p2 = 'aa';
  const pick = (who) => G.map((g) => `<button class="btn small ghost" data-${who}="${g}">${show(g)}</button>`).join('');
  el.innerHTML = `<p class="small soft">${t('lab.genetics.parent', { n: 1 })}</p><div class="lab-row">${pick('a')}</div>
    <p class="small soft">${t('lab.genetics.parent', { n: 2 })}</p><div class="lab-row">${pick('b')}</div>
    <table id="sq" style="border-collapse:collapse;margin:10px 0;text-align:center;font-size:20px"></table>
    <div class="lab-nums" id="nums" aria-live="polite"></div><p class="lab-goal" id="goal"></p>`;
  const cellStyle = 'border:2px solid var(--line);width:72px;height:56px';
  const draw = () => {
    el.querySelectorAll('[data-a]').forEach((b) => b.classList.toggle('on', b.dataset.a === p1));
    el.querySelectorAll('[data-b]').forEach((b) => b.classList.toggle('on', b.dataset.b === p2));
    const kid = (a, b) => { const g = [a, b].sort().join(''); return `<td style="${cellStyle};background:${g === 'aa' ? '#fde68a' : '#bbf7d0'}">${show(g)}<br><small>${t(g === 'aa' ? 'lab.genetics.short' : 'lab.genetics.tall')}</small></td>`; };
    el.querySelector('#sq').innerHTML = `<tr><th style="${cellStyle}"></th>${[...p2].map((b) => `<th style="${cellStyle}">${show(b)}</th>`).join('')}</tr>`
      + [...p1].map((a) => `<tr><th style="${cellStyle}">${show(a)}</th>${[...p2].map((b) => kid(a, b)).join('')}</tr>`).join('');
    const c = cross(p1, p2), tall = c.AA + c.Aa;
    nums(el, [[t('lab.genetics.tall'), `${tall} / 4`], [t('lab.genetics.short'), `${c.aa} / 4`], [t('lab.genetics.ratio'), `${tall} : ${c.aa}`]]);
    goal(el, t, 'genetics', tall === 3 && c.aa === 1);
  };
  el.querySelectorAll('[data-a]').forEach((b) => (b.onclick = () => { p1 = b.dataset.a; draw(); }));
  el.querySelectorAll('[data-b]').forEach((b) => (b.onclick = () => { p2 = b.dataset.b; draw(); }));
  draw();
}
