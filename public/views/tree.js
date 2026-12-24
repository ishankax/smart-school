// Knowledge tree: #/tree/<subject>. Each branch is one topic (Addition, Plants...) growing from Grade 1 to 5;
// leaves are the lessons. A student's finished lessons are filled in and their own grade is marked.
import { api } from '../api.js';
import { t, lang } from '../i18n.js';
import { html, raw, icon, speak } from '../ui.js';
import { STRANDS, strandOf } from '../explore/strands.js';

const GRADES = [1, 2, 3, 4, 5];

export default async function treeView({ main, args, state }) {
  const subject = STRANDS[args[0]] ? args[0] : 'mathematics';
  const u = state.me?.user || {};
  const ulang = u.lang || lang;
  main.innerHTML = html`<p class="soft">${t('act.loading')}</p>`;
  const [trees, prog] = await Promise.all([
    Promise.all(GRADES.map((g) => api('GET', `/api/curriculum?grade=${g}&lang=${ulang}`).catch(() => ({ syllabi: [] })))),
    u.grade ? api('GET', `/api/users/${u.id}/progress`).catch(() => null) : null,
  ]);
  const done = new Set(prog?.doneIds || []);
  // branch key -> grade -> units
  const branches = new Map([...STRANDS[subject].map((s) => [s.key, new Map()]), ['other', new Map()]]);
  trees.forEach((tr, i) => {
    for (const y of tr.syllabi.filter((x) => x.subject === subject)) {
      for (const unit of y.units) {
        if (/revision/i.test(unit.titleEn || '')) continue;
        const key = strandOf(subject, unit.titleEn) || 'other';
        const byGrade = branches.get(key);
        if (!byGrade.has(GRADES[i])) byGrade.set(GRADES[i], []);
        byGrade.get(GRADES[i]).push({ ...unit, grade: GRADES[i], syllabusId: y.id });
      }
    }
  });
  const label = (key) => {
    const s = STRANDS[subject].find((x) => x.key === key);
    return s ? s[lang] || s.en : t('tree.other');
  };
  const name = (unit) => (lang === 'si' || !unit.titleEn ? unit.title : unit.titleEn);
  const href = (unit) => (unit.docId ? `#/doc/${encodeURIComponent(unit.docId)}/${unit.fromPage}` : `#/curriculum/${unit.grade}/${unit.syllabusId}`);
  const shown = [...branches].filter(([, m]) => m.size);

  main.innerHTML = html`
    <div class="sec"><h1 style="margin:0">${t('tree.title')}</h1>
      <button class="icon-btn" id="say" aria-label="${t('student.readAloud')}">${icon.speak}</button></div>
    <p class="soft">${t('tree.lead')}</p>
    <div class="seg" role="tablist" style="margin-bottom:12px">${Object.keys(STRANDS).map((k) => raw(html`<a role="tab" href="#/tree/${k}"
      aria-selected="${k === subject}" class="${k === subject ? 'on' : ''}">${t(`subject.${k}`)}</a>`))}</div>
    ${u.grade ? raw(html`<p class="small"><span class="leaf done" aria-hidden="true">&nbsp;</span> ${t('tree.keyDone')}
      <span class="leaf now" aria-hidden="true">&nbsp;</span> ${t('tree.keyNow', { n: u.grade })}</p>`) : ''}
    ${shown.length ? '' : raw(html`<p class="card empty">${t('tree.none')}</p>`)}
    <div class="tree">${shown.map(([key, byGrade]) => {
      const all = [...byGrade.values()].flat();
      const got = all.filter((x) => done.has(x.id)).length;
      return raw(html`<details class="card branch" ${u.grade && byGrade.has(u.grade) ? 'open' : ''}>
        <summary><b>${label(key)}</b> <span class="small soft">${t('tree.count', { n: all.length })}${got ? ` · ${t('tree.done', { n: got })}` : ''}</span></summary>
        <ol class="trunk">${[...byGrade].sort((a, b) => a[0] - b[0]).map(([g, list]) => raw(html`<li class="${g === u.grade ? 'here' : ''}">
          <span class="g">${t('grade.n', { n: g })}</span>
          <span class="leaves">${list.map((x) => raw(html`<a class="leaf ${done.has(x.id) ? 'done' : ''} ${g === u.grade ? 'now' : ''}" href="${href(x)}">${name(x)}</a>`))}</span>
        </li>`))}</ol></details>`);
    })}</div>`;
  main.querySelector('#say').onclick = () => speak(t('tree.lead'), lang);
}
