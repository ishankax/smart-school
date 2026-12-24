// "Ask me more" (#/ask): a question gets sentences copied from library textbook and guide pages, each with a link
// to its page. Nothing is generated, so a child only reads book text. With no answer the child can send the
// question to their class thread, where the teacher and parents see it.
import { t, lang } from '../i18n.js';
import { html, raw, icon, speak, toast, busy, errText } from '../ui.js';
import { api } from '../api.js';

// Voice from the sentence's own script: guides mix English songs and examples into Sinhala pages.
const scriptLang = (s) => (/[\u0D80-\u0DFF]/.test(s) ? 'si' : /[\u0B80-\u0BFF]/.test(s) ? 'ta' : 'en');

export default async function askView({ main, state }) {
  const u = state.me?.user || {};
  main.innerHTML = html`<h1>${t('ask.title')}</h1><p class="soft">${t('ask.lead')}</p>
    <form class="card ask-form" id="f">
      <label for="q">${t('ask.label')}</label>
      <div class="row"><input id="q" name="q" maxlength="200" required autocomplete="off" class="grow">
        <button class="btn" id="go">${icon.search}${t('ask.go')}</button></div>
    </form>
    <div id="out" aria-live="polite"></div>`;
  const form = main.querySelector('#f');
  const out = main.querySelector('#out');
  form.onsubmit = (ev) => {
    ev.preventDefault();
    const q = form.q.value.trim();
    if (!q) return;
    busy(main.querySelector('#go'), async () => {
      try {
        const r = await api('POST', '/api/ask', { q, grade: u.grade, lang: u.lang || lang });
        show(q, r.picks || []);
      } catch (e) {
        if (e?.error !== 'locked') throw e;
        out.innerHTML = html`<div class="card empty"><p>${t('pay.askLocked')}</p><a class="btn" href="#/pay">${t('pay.title')}</a></div>`;
      }
    });
  };

  function show(q, picks) {
    if (!picks.length) {
      out.innerHTML = html`<div class="card empty"><p>${t('ask.none')}</p>
        <button type="button" class="btn ghost" id="send">${icon.people}${t('ask.send')}</button></div>`;
      const btn = out.querySelector('#send');
      btn.onclick = () => busy(btn, async () => {
        try {
          await api('POST', '/api/ask/forward', { q });
          out.innerHTML = html`<div class="card empty">${t('ask.sent')}</div>`;
        } catch (e) {
          toast(e?.error === 'no_class' ? t('ask.noClass') : errText(e));
        }
      });
      return;
    }
    out.innerHTML = html`<div id="tutor"><button type="button" class="btn accent" id="ex">${icon.star}${t('ask.explain')}</button></div>
      <p class="small soft">${t('ask.fromBooks')}</p>
      ${picks.map((p, i) => raw(html`<article class="card ask-pick"><div class="row"><b class="chip">${i + 1}</b>
        <p class="grow" style="margin:0">${p.text}</p>
        <button type="button" class="icon-btn" data-say="${p.text}" aria-label="${t('student.readAloud')}">${icon.speak}</button></div>
        <a class="small" href="#/doc/${encodeURIComponent(p.docId)}/${p.n}">${t('ask.page', { title: p.title, n: p.n })}</a></article>`))}`;
    // The tutor: an AI explanation built only from the sentences below; [n] marks point at them.
    const box = out.querySelector('#tutor');
    out.querySelector('#ex').onclick = (ev) => busy(ev.currentTarget, async () => {
      const r = await api('POST', '/api/ask/explain', { q, grade: u.grade, lang: u.lang || lang }).catch((e) => ({ error: e }));
      if (r.error) return (box.innerHTML = html`<p class="card empty">${r.error.status === 429 ? t('ask.aiLimit') : r.error.status === 403 ? t('ask.aiOff') : t('ask.aiBusy')}</p>`);
      if (!r.answer) return (box.innerHTML = html`<p class="card empty">${t('ask.aiNone')}</p>`);
      box.innerHTML = html`<article class="card"><div class="row"><span class="chip">${t('ask.aiChip')}</span><span class="grow"></span>
        <button type="button" class="icon-btn" data-say="${r.answer.replace(/\[\d+\]/g, '')}" aria-label="${t('student.readAloud')}">${icon.speak}</button></div>
        <p style="font-size:1.08em;line-height:1.6">${r.answer}</p><p class="small soft" style="margin:0">${t('ask.aiNote')}</p></article>`;
      box.querySelector('[data-say]').onclick = (e) => speak(e.currentTarget.dataset.say, scriptLang(e.currentTarget.dataset.say));
    });
    out.querySelectorAll('[data-say]').forEach((b) => (b.onclick = () => {
      if (!speak(b.dataset.say, scriptLang(b.dataset.say))) b.disabled = true;
    }));
  }
}
