// Printable report card: #/report/<child>/<class>/<term>. Parents, teachers and admins who may view the child.
import { api } from '../api.js';
import { t, lang } from '../i18n.js';
import { html, raw, initials } from '../ui.js';

const LEVELS = ['far', 'near', 'proficient'];
const ctext = (k) => (lang === 'si' ? k.textSi : k.textEn || k.textSi);

export default async function reportView({ main, args }) {
  const [child, cls, term] = args.map((a) => (a ? Number(a) : null));
  const q = new URLSearchParams();
  if (cls) q.set('class', cls);
  if (term) q.set('term', term);
  const { report: r } = await api('GET', `/api/users/${child}/report?${q}`);
  if (!r) {
    main.innerHTML = html`<div class="card empty"><p>${t('report.none')}</p></div>`;
    return;
  }
  const mk = new Map(r.marks.map((m) => [m.subject, m.mark]));
  const subjects = r.subjects.filter((s) => mk.has(s));
  const a = r.attendance;
  const proficient = r.competencies.filter((k) => k.level === 'proficient').length;
  main.innerHTML = html`
    <div class="sec no-print"><h1 style="margin:0">${t('report.title')}</h1>
      <button class="btn ghost small" id="print">${t('act.print')}</button></div>
    <article class="card report">
      <div class="row"><span class="avatar">${initials(r.info?.child)}</span>
        <div class="grow"><h2 style="margin:0">${r.info?.child}</h2>
          <p class="small soft" style="margin:0">${r.class.name} · ${t('grade.n', { n: r.class.grade })} · ${t('class.term', { n: r.term })}</p>
          <p class="small soft" style="margin:0">${r.info?.org} · ${r.info?.teacher}</p></div></div>
      ${subjects.length ? raw(html`<table class="reg" style="margin-top:12px"><thead><tr><th scope="col">${t('report.subject')}</th>
        <th scope="col">${t('report.mark')}</th></tr></thead><tbody>${subjects.map((s) => raw(html`<tr><th scope="row">${t(`subject.${s}`)}</th>
        <td>${mk.get(s)}</td></tr>`))}</tbody></table>`) : raw(html`<p class="small soft">${t('report.noMarks')}</p>`)}
      ${a && a.present != null ? raw(html`<p>${t('report.attendance', { present: a.present, late: a.late, absent: a.absent })}</p>`) : ''}
      ${r.competencies.length ? raw(html`<h3>${t('comp.title')}</h3>
        <p class="small">${t('comp.count', { n: proficient, total: r.competencies.length })}</p>
        <p class="small">${LEVELS.slice().reverse().map((l) => raw(html`<span class="dot lv-${l}"></span> ${t(`comp.${l}`)} &nbsp; `))}</p>
        <ul class="comp-list">${r.competencies.map((k) => raw(html`<li>${k.level ? raw(html`<span class="dot lv-${k.level}"
          aria-label="${t(`comp.${k.level}`)}"></span>`) : raw('<span class="dot"></span>')} ${k.num}. ${ctext(k)}</li>`))}</ul>`) : ''}
      ${r.comment ? raw(html`<h3>${t('marks.comment')}</h3><p>${r.comment}</p>`) : ''}
    </article>`;
  main.querySelector('#print').onclick = () => window.print();
}
