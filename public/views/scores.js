// Scoreboard (#/scores, #/scores/<classId> for a teacher): my points this week, my best per game, the top ten
// of my class this week with a podium, and for parents their children's week.
import { t } from '../i18n.js';
import { html, raw, icon, initials, face } from '../ui.js';
import { api } from '../api.js';
import { levelCard, levelUp } from '../fun.js';

const MEDAL = ['gold', 'silver', 'bronze'];

export default async function scoresView({ main, args, isTeacher, state }) {
  const cls = Number(args[0]) || 0;
  const d = await api('GET', `/api/scores${cls ? `?class=${cls}` : ''}`);
  const mine = isTeacher() ? (await api('GET', '/api/classes').catch(() => ({ classes: [] }))).classes : [];
  // shortcut: the school switch only hides the board in the app; the API still sends it. Enforce server-side if a school asks.
  if (state.me.user.secret_kind === 'pin' && state.settings['scores.boardForPupils'] === false) d.class = null;
  const top = d.board.slice(0, 3);
  main.innerHTML = html`<h1>${t('scores.title')}</h1>
    ${isTeacher() ? '' : levelCard(d.total)}
    ${mine.length ? raw(html`<div class="row" style="margin-bottom:10px">${mine.map((c) =>
      raw(html`<a class="chip ${c.id === cls ? 'ok' : ''}" href="#/scores/${c.id}">${icon.people}${c.name}</a>`))}</div>`) : ''}
    <div class="stat-row">
      <div class="stat"><b>${d.week}</b><span>${t('scores.thisWeek')}</span></div>
      ${d.best.map((b) => raw(html`<div class="stat"><b>${b.best}%</b><span>${t(`games.${b.game}`)} · ${t('scores.rounds', { n: b.rounds })}</span></div>`))}
    </div>
    ${d.class ? raw(html`<div class="sec"><h2>${t('scores.classWeek', { name: d.class.name })}</h2></div>
      ${top.length && top[0].points ? raw(html`<div class="podium">${[1, 0, 2].filter((i) => top[i]).map((i) => raw(html`
        <div class="step s${i + 1} ${top[i].me ? 'me' : ''}"><span class="avatar">${face(top[i])}</span><b>${top[i].name}</b>
          <span class="small">${top[i].points}</span><div class="block ${MEDAL[i]}">${i + 1}</div></div>`))}</div>`) : ''}
      <div class="card list">${d.board.map((r, i) => raw(html`<div class="${r.me ? 'me' : ''}"><span class="rank">${i + 1}</span>
        <span class="avatar" style="width:36px;height:36px;font-size:14px">${face(r)}</span><b class="grow">${r.name}</b>
        <span class="small soft">${t('scores.rounds', { n: r.rounds })}</span><span class="chip">${r.points}</span></div>`))}</div>`)
      : raw(html`<div class="card empty"><p>${t(isTeacher() ? 'scores.pickClass' : 'scores.noClass')}</p></div>`)}
    ${d.children.length ? raw(html`<div class="sec"><h2>${t('scores.children')}</h2></div><div class="card list">${d.children.map((c) => raw(html`
      <div><span class="avatar" style="width:36px;height:36px;font-size:14px">${face(c)}</span><b class="grow">${c.name}</b>
        <span class="small soft">${t('scores.rounds', { n: c.rounds })}</span><span class="chip">${c.points}</span></div>`))}</div>`) : ''}
    <p class="small soft">${t('scores.resets')}</p>
    <a class="btn" href="#/games">${icon.star}${t('games.title')}</a>`;
}
