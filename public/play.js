// Labs without the app shell or a sign-in, for the Android app's Play tab (and any shared link):
// /play?grade=3&lang=si lists the grade's labs; ?lab=<id> opens one. Labs are static and call no API.
import { html, raw } from './ui.js';
import { loadLang } from './i18n.js';
import { LABS, labName } from './labs/index.js';

const q = new URLSearchParams(location.search);
const want = ['si', 'en', 'ta'].includes(q.get('lang')) ? q.get('lang') : 'si';
await loadLang(want);
const { t, lang } = await import('./i18n.js');
document.documentElement.lang = lang;
if (q.get('child') !== '1') document.documentElement.dataset.theme = 'calm';
const main = document.getElementById('main');
const lab = LABS.find((l) => l.id === q.get('lab'));
const keep = (id) => { const p = new URLSearchParams(q); id ? p.set('lab', id) : p.delete('lab'); return `?${p}`; };

if (!lab) {
  const grade = Number(q.get('grade'));
  const list = grade ? LABS.filter((l) => l.grades.includes(grade)) : LABS;
  main.innerHTML = html`<div class="tiles">${list.map((l) => raw(html`<a class="tile" href="${keep(l.id)}">
    <b>${labName(t, l)}</b><span class="small">${t(l.phet ? 'lab.phet.short' : `lab.${l.id}.short`)}</span></a>`))}</div>`;
} else {
  main.innerHTML = html`<a class="small" href="${keep(null)}">${t('lab.all')}</a><h1 style="margin:8px 0">${labName(t, lab)}</h1>
    <p class="soft">${t(lab.phet ? 'lab.phet.how' : `lab.${lab.id}.how`)}</p><section class="card lab" id="stage"></section>`;
  const mod = await import(`./labs/${lab.phet ? 'phet' : lab.id}.js`);
  mod.default(main.querySelector('#stage'), { t, lang, child: q.get('child') === '1', lab });
}
