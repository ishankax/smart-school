// On-screen activity tasks, one at a time, by tapping (no dragging): fine on a cheap phone and for Grade 1 children.
// Only num asks the child to type (a number). Rules are in logic.js. Results stay on the device.
import { html, raw, PICS } from '../ui.js';
import { check, shuffle, picOf, matchRights, parseNum } from './logic.js';
import { HANDS } from './hands.js';

let picsP;
/** Pictures from /explore/pictures.json, flattened, loaded once. */
export const loadPics = () => (picsP ??= fetch('/explore/pictures.json').then((r) => r.json()).then((s) => s.flatMap((x) => x.items)).catch(() => []));

/**
 * Show `tasks` in `el` one by one. `onDone(right, total)` runs after the last; `right` counts first-try answers.
 * `opts`: { t, lang, pics }.
 */
// reveal: true adds a Show answer button (board mode, where the teacher leads the whole class).
export function renderTasks(el, tasks, { t, lang, pics = [], onDone = () => {}, reveal = false }) {
  let i = 0;
  let right = 0;
  const label = (s, big = false) => {
    const p = String(s).startsWith('pic:') ? picOf(s, pics) : null;
    if (!p) return html`<span>${String(s).replace(/^pic:/, '')}</span>`;
    return html`<img class="${big ? 'act-pic big' : 'act-pic'}" src="${PICS}${p.img.slice(5)}" alt="" width="${p.w}" height="${p.h}" loading="lazy"><span>${p[lang] || p.en}</span>`;
  };
  const next = (firstTry) => {
    if (firstTry) right++;
    i++;
    setTimeout(() => {
      if (i < tasks.length) return show();
      el.innerHTML = html`<div class="act-end"><b>${t('activity.done', { n: right, m: tasks.length })}</b></div>`;
      onDone(right, tasks.length);
    }, 800);
  };
  function show() {
    const x = tasks[i];
    const pic = x.pic ? picOf(x.pic, pics) : null;
    el.innerHTML = html`<div class="act">
      ${tasks.length > 1 ? raw(html`<p class="small soft">${t('activity.progress', { n: i + 1, m: tasks.length })}</p>`) : ''}
      <p class="act-q"><b>${x.q}</b></p>
      ${pic && x.t !== 'count' ? raw(label(`pic:${pic.k}`, true)) : ''}
      <div class="act-body"></div><p class="act-msg" role="status" aria-live="polite"></p>
      ${reveal ? raw(html`<button type="button" class="btn small ghost act-reveal">${t('sb.answer')}</button>`) : ''}</div>`;
    const body = el.querySelector('.act-body');
    const msg = el.querySelector('.act-msg');
    let missed = false;
    let want = null; // the right option's data-v for the current step
    el.querySelector('.act-reveal')?.addEventListener('click', () => body.querySelector(`[data-v="${want}"]`)?.classList.add('ok'));
    const ok = (b) => { b?.classList.add('ok'); msg.textContent = t('activity.right'); };
    const no = (b) => { missed = true; b?.classList.add('no'); setTimeout(() => b?.classList.remove('no'), 600); msg.textContent = t('activity.again'); };
    const buttons = (items, onTap) => {
      body.innerHTML = `<div class="act-opts">${items.map(([v, s]) => html`<button type="button" class="btn ghost act-opt" data-v="${v}">${raw(label(s))}</button>`).join('')}</div>`;
      body.querySelectorAll('.act-opt').forEach((b) => { b.onclick = () => onTap(b.dataset.v, b); });
    };
    // One choice at a time; `steps` are [question text or null, right value, options [[value, label]]].
    const sequence = (steps, sub) => {
      let k = 0;
      const step = () => {
        const [q, right, opts] = steps[k];
        want = String(right);
        sub.innerHTML = q ? html`<p class="act-item">${raw(label(q, true))}</p>` : '';
        buttons(opts, (v, b) => {
          if (v !== want) return no(b);
          b.classList.add('ok');
          if (++k < steps.length) setTimeout(step, 400);
          else { ok(b); next(!missed); }
        });
      };
      step();
    };
    if (HANDS[x.t]) {
      HANDS[x.t]({ x, body, t, label, buttons, ok, no, done: () => next(!missed), want: (v) => { want = v; }, say: (s) => { msg.textContent = s; } });
    } else if (x.t === 'choose') {
      want = String(x.a);
      buttons(shuffle(x.opts.map((o, k) => [k, o])), (v, b) => (Number(v) === x.a ? (ok(b), next(!missed)) : no(b)));
    } else if (x.t === 'tf') {
      want = String(check(x, true));
      buttons([['true', t('activity.true')], ['false', t('activity.false')]], (v, b) => (check(x, v === 'true') ? (ok(b), next(!missed)) : no(b)));
    } else if (x.t === 'count') {
      want = String(x.n);
      const p = x.pic ? picOf(x.pic, pics) : null;
      const one = p ? html`<img class="act-pic" src="${PICS}${p.img.slice(5)}" alt="" width="${p.w}" height="${p.h}" loading="lazy">` : '<span class="act-dot"></span>';
      const opts = shuffle([...new Set([x.n, x.n + 1, Math.max(1, x.n - 1), x.n + 2])]).map((v) => [v, String(v)]);
      el.querySelector('.act-q').insertAdjacentHTML('afterend', `<div class="act-count">${one.repeat(x.n)}</div>`);
      buttons(opts, (v, b) => (check(x, Number(v)) ? (ok(b), next(!missed)) : no(b)));
    } else if (x.t === 'num') {
      // Typed number; want stays null, so board-mode Show answer does nothing (like trace, record, spot).
      body.innerHTML = html`<div class="act-num"><button type="button" class="btn ghost small" data-c="sign" aria-label="${t('activity.numSign')}">±</button><input type="text" inputmode="decimal" autocomplete="off" enterkeyhint="done" aria-label="${x.q}" placeholder="${t('activity.numPlaceholder')}">${x.unit ? raw(html`<span class="act-unit">${x.unit}</span>`) : ''}<button type="button" class="btn small" data-c="check">${t('hands.check')}</button></div>`;
      const input = body.querySelector('input');
      const go = body.querySelector('[data-c="check"]');
      // Phone decimal keypads have no minus key: the ± button flips a leading minus.
      body.querySelector('[data-c="sign"]').onclick = () => {
        const v = input.value.trim();
        input.value = /^[-\u2212]/.test(v) ? v.slice(1) : `-${v}`;
        input.focus();
      };
      const answer = () => {
        if (input.disabled) return;
        const n = parseNum(input.value);
        if (n === null) { msg.textContent = t('activity.numBad'); return; }
        if (!check(x, n)) return no(go);
        input.disabled = true;
        ok(go);
        next(!missed);
      };
      go.onclick = answer;
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); answer(); } });
      input.focus();
    } else if (x.t === 'fill') {
      // The sentence with its gap; the right word goes into the gap.
      want = String(x.a);
      const [before, after] = x.text.split('___');
      el.querySelector('.act-q').insertAdjacentHTML('afterend', html`<p class="act-item act-fill">${before}<span class="act-gap"></span>${after}</p><p class="small soft">${t('activity.fillHint')}</p>`);
      const gap = el.querySelector('.act-gap');
      buttons(shuffle(x.opts.map((o, k) => [k, o])), (v, b) => {
        if (Number(v) !== x.a) return no(b);
        gap.textContent = x.opts[x.a];
        gap.classList.add('full');
        ok(b);
        next(!missed);
      });
    } else {
      const sub = document.createElement('div');
      body.before(sub);
      if (x.t === 'sort') {
        const groups = x.groups.map((g, k) => [k, g]);
        sequence(shuffle(x.items.map((p, k) => k)).map((k) => [x.items[k][0], x.items[k][1], groups]), sub);
      } else if (x.t === 'match') {
        // A right side used twice ("2 + 3" and "1 + 4" both "5") is one button, right for both pairs.
        const { texts, want: right } = matchRights(x.pairs);
        const rights = shuffle(texts.map((s, k) => [k, s]));
        sequence(x.pairs.map((p, k) => [p[0], right[k], rights]), sub);
      } else if (x.t === 'order') {
        // Tap the steps in order; each right tap adds it to the growing list above.
        const opts = shuffle(x.steps.map((s, k) => [k, s]));
        let k = 0;
        want = '0';
        sub.innerHTML = '<ol class="act-list"></ol>';
        buttons(opts, (v, b) => {
          if (x.steps[Number(v)] !== x.steps[k]) return no(b); // a repeated step text is right in either place
          sub.firstChild.insertAdjacentHTML('beforeend', html`<li>${x.steps[k]}</li>`);
          b.disabled = true;
          b.classList.add('ok');
          want = String(k + 1);
          if (++k === x.steps.length) { ok(null); next(!missed); }
        });
        el.querySelector('.act-q').insertAdjacentHTML('afterend', html`<p class="small soft">${t('activity.tapOrder')}</p>`);
      }
    }
  }
  if (tasks.length) show();
  else onDone(0, 0);
}
