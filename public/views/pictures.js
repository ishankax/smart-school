// Picture sets: #/pictures lists the sets, #/pictures/<set> shows picture cards and a picture quiz.
// Pictures are openly licensed Wikimedia Commons files copied to our R2 bucket (scripts/pics-build.py); every one
// carries its author and licence, shown in the large view.
import { t, lang } from '../i18n.js';
import { html, raw, icon, speak, toast, openSheet } from '../ui.js';
import { quizRound } from '../explore/pictures.js';

const FILES = 'https://files.eschool.edu.lk/';
let manifest;
const nameOf = (x) => x[lang] || x.en;
const img = (x, cls = '', alt = nameOf(x)) => raw(html`<img class="${cls}" src="${FILES}${x.img}" alt="${alt}" loading="lazy" width="${x.w}" height="${x.h}">`);

export default async function picturesView({ main, args }) {
  manifest ??= await fetch('/explore/pictures.json').then((r) => r.json());
  const set = manifest.find((s) => s.key === args[0]);
  if (!set) {
    main.innerHTML = html`<h1>${t('pics.title')}</h1><p class="soft">${t('pics.lead')}</p>
      <div class="tiles">${manifest.map((s) => raw(html`<a class="tile pic-tile" href="#/pictures/${s.key}">${img(s.items[0])}
        <b>${t(`pics.set.${s.key}`)}</b><span class="small">${t('pics.count', { n: s.items.length })}</span></a>`))}</div>`;
    return;
  }
  let quiz = null;
  const draw = () => {
    main.innerHTML = html`<a class="small" href="#/pictures">${t('pics.all')}</a>
      <div class="sec"><h1 style="margin:0">${t(`pics.set.${set.key}`)}</h1>
        <button type="button" class="btn small ${quiz ? '' : 'ghost'}" id="quiz">${icon.star}${t(quiz ? 'pics.stopQuiz' : 'pics.quiz')}</button></div>
      <div id="body"></div>`;
    main.querySelector('#quiz').onclick = () => { quiz = quiz ? null : { right: 0, tries: 0, round: null }; draw(); };
    const body = main.querySelector('#body');
    if (quiz) return quizRoundView(body);
    body.innerHTML = html`<div class="pics">${set.items.map((x, i) => raw(html`<button type="button" class="card pic" data-i="${i}">
      ${img(x)}<b>${nameOf(x)}</b></button>`))}</div>`;
    body.querySelectorAll('[data-i]').forEach((b) => (b.onclick = () => big(set.items[Number(b.dataset.i)])));
  };

  function quizRoundView(body) {
    quiz.round = quizRound(set.items, Math.random, quiz.round?.answer);
    const { answer, choices } = quiz.round;
    body.innerHTML = html`<div class="card quiz-card">
      ${img(answer, 'quiz-img', t('pics.whatIs'))}
      <p style="margin:10px 0"><b>${t('pics.whatIs')}</b> <span class="small soft">${t('maps.score', { a: quiz.right, b: quiz.tries })}</span></p>
      <div class="choices">${choices.map((c) => raw(html`<button type="button" class="btn ghost" data-k="${c.k}">${nameOf(c)}
        <span class="icon-btn" data-say="${nameOf(c)}" aria-hidden="true">${icon.speak}</span></button>`))}</div></div>`;
    body.querySelectorAll('[data-say]').forEach((s) => (s.onclick = (ev) => { ev.stopPropagation(); speak(s.dataset.say, lang); }));
    body.querySelectorAll('[data-k]').forEach((b) => (b.onclick = () => {
      quiz.tries++;
      if (b.dataset.k === answer.k) { quiz.right++; toast(t('maps.right')); quizRoundView(body); }
      else { b.disabled = true; b.classList.add('wrong'); toast(t('pics.tryAgain')); body.querySelector('.soft').textContent = t('maps.score', { a: quiz.right, b: quiz.tries }); }
    }));
  }

  draw();
}

function big(x) {
  const panel = openSheet(html`<figure class="pic-big">${img(x)}
    <figcaption><div class="row" style="justify-content:space-between"><b style="font-size:22px">${nameOf(x)}</b>
      <button type="button" class="icon-btn" id="say" aria-label="${t('student.readAloud')}">${icon.speak}</button></div>
      <span class="soft">${['si', 'en', 'ta'].filter((l) => l !== lang).map((l) => x[l]).filter(Boolean).join(' · ')}</span>
      <p class="small soft" style="margin:8px 0 0">${t('pics.credit')}: ${x.credit} · <a href="${x.src}" target="_blank" rel="noopener">${t('pics.source')}</a></p>
    </figcaption></figure>`);
  panel.querySelector('#say').onclick = () => speak(nameOf(x), lang);
}
