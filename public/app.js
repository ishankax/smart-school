// Shell: session, theme, language, hash router and navigation.
import { api } from './api.js';
import { loadLang, t, lang } from './i18n.js';
import { html, raw, $, icon, esc, closeSheet, PICS, toast } from './ui.js';
import { applyLook, tour } from './fun.js';

const state = { me: null, settings: {}, registry: [], org: 1 };

// Hash routes: #/<view>/<arg>/<arg>
const ROUTES = {
  '': 'home', login: 'auth', register: 'auth', reset: 'auth', switch: 'switcher', children: 'home-parent', library: 'library',
  doc: 'reader', curriculum: 'curriculum', admin: 'admin', settings: 'settings', teach: 'home-teacher', class: 'class', report: 'report', lab: 'lab', lesson: 'lesson', tree: 'tree', maps: 'maps', pictures: 'pictures', ask: 'ask', pay: 'pay', games: 'games', scores: 'scores', tools: 'tools', helpers: 'helpers', papers: 'papers', practice: 'practice', mock: 'mock', review: 'review', smartboard: 'smartboard', remote: 'remote', join: 'join', sheet: 'sheet',
};
const PUBLIC = new Set(['login', 'register', 'reset']);
// Route -> admin panel feature switch (features.<key>); a switched-off part opens the home screen instead.
const FEATURE = { library: 'library', doc: 'library', lesson: 'lessons', games: 'games', practice: 'practice', mock: 'mock', lab: 'labs', maps: 'maps',
  pictures: 'pictures', tree: 'tree', smartboard: 'smartboard', remote: 'smartboard', tools: 'tools', ask: 'ask', scores: 'scores', pay: 'pay' };
const featureOff = (route) => FEATURE[route] && state.settings?.[`features.${FEATURE[route]}`] === false;

const roles = () => new Set((state.me?.memberships || []).filter((m) => m.status === 'active').map((m) => m.role));
export const isAdmin = () => !!state.me?.user?.is_platform_admin || roles().has('platform_admin');
export const isTeacher = () => roles().has('teacher') || roles().has('school_admin');
export function isChild() {
  const u = state.me?.user;
  const grades = state.settings['ui.childModeGrades'] || [1, 2];
  return u?.secret_kind === 'pin' && grades.includes(Number(u.grade));
}

// "View as": an admin previews another role's screens with their own account. Only the screens change; every API
// call is still the admin's, so nothing is done in anyone else's name. Platform admins can pick every role; school
// admins can preview the people they look after (students, parents, teachers).
const VIEW = 'viewAs';
const schoolAdminOrg = (me) => (me?.memberships || []).find((m) => m.role === 'school_admin' && m.status === 'active');
export function viewAsOptions() {
  const all = ['student:1', 'student:3', 'student:5', 'student:8', 'student:11', 'parent', 'teacher'];
  return state.realPlatformAdmin ? [...all, 'school_admin'] : all;
}
function viewAs(me) {
  state.realPlatformAdmin = !!me?.user?.is_platform_admin;
  const school = schoolAdminOrg(me);
  state.realAdmin = state.realPlatformAdmin || !!school;
  const v = state.realAdmin && sessionStorage.getItem(VIEW);
  if (!v || !viewAsOptions().includes(v)) return me;
  const [as, grade] = v.split(':');
  const user = { ...me.user, is_platform_admin: false, secret_kind: as === 'student' ? 'pin' : 'password', grade: as === 'student' ? Number(grade) || 3 : null };
  const org = school ? { orgId: school.orgId, orgName: school.orgName } : { orgId: 1, orgName: 'Smart School' };
  const memberships = [{ ...org, role: as, status: 'active' }];
  return { ...me, user, memberships, children: as === 'parent' ? me.children : [], viewAs: as };
}
export async function setViewAs(v) {
  if (v) sessionStorage.setItem(VIEW, v); else sessionStorage.removeItem(VIEW);
  await refreshMe(); go('#/');
}

// The org whose settings apply: the first active school or class, else the platform.
function primaryOrg(me) {
  const ids = (me?.memberships || []).filter((m) => m.status === 'active' && m.orgId !== 1).map((m) => m.orgId);
  return ids.length ? Math.min(...ids) : 1;
}

export async function refreshMe() {
  try {
    state.me = viewAs(await api('GET', '/api/me'));
  } catch (e) {
    if (e.status !== 401) throw e;
    state.me = null;
  }
  state.org = primaryOrg(state.me);
  if (state.me) {
    const s = await api('GET', `/api/orgs/${state.org}/settings`).catch(() => ({ values: {}, registry: [] }));
    state.settings = s.values || {};
    state.registry = s.registry || [];
  }
  applyTheme();
}

function applyTheme() {
  const theme = state.me?.user?.theme || (isChild() ? state.settings['ui.theme.child'] || 'clay' : state.settings['ui.theme.adult'] || 'calm');
  document.documentElement.dataset.theme = theme;
  document.documentElement.classList.toggle('child', isChild());
  applyLook(state.me ? state.settings : {});
}

export const go = (hash) => { if (location.hash === hash) render(); else location.hash = hash; };

function navItems() {
  if (!state.me) return [];
  // Children: the four places they use most, plus their own look and settings.
  if (state.me.user.secret_kind === 'pin') return [['#/', icon.home, 'nav.home'], ['#/games', icon.star, 'games.title'], ['#/library', icon.book, 'nav.books'],
    ['#/scores', icon.ok, 'scores.title'], ['#/settings', icon.user, 'nav.me']];
  const items = [['#/', icon.home, 'nav.home']];
  if (isTeacher()) items.push(['#/teach', icon.people, 'nav.class']);
  items.push(['#/curriculum', icon.map, 'nav.curriculum'], ['#/library', icon.book, 'nav.library']);
  if (isAdmin()) items.push(['#/admin/users', icon.shield, 'nav.admin']);
  else items.push(['#/settings', icon.user, 'nav.me']);
  return items.filter(([h]) => !featureOff(h.replace('#/', '').split('/')[0])).slice(0, 5);
}

// A related photo for each page: the ribbon chips and the page title banner use it.
const PHOTO = {
  '': 'school/classroom', 'library': 'school/library', 'curriculum': 'school/blackboard', 'lesson': 'school/teacher', 'teach': 'school/teacher', 'class': 'school/teacher', 'lab': 'school/microscope', 'tree': 'plants/bo-tree', 'maps': 'school/world-map', 'pictures': 'school/camera', 'ask': 'school/question-mark', 'pay': 'school/coins', 'admin': 'school/padlock', 'settings': 'school/gear', 'report': 'school/notebook', 'games': 'school/jigsaw', 'papers': 'school/exam', 'practice': 'school/pencil', 'mock': 'school/exam', 'review': 'school/notebook', 'scores': 'school/trophy', 'tools': 'school/toolbox', 'helpers': 'school/robot', 'switch': 'school/bag', 'children': 'school/bag',
};
const LABEL = {
  '': 'nav.home', library: 'nav.library', curriculum: 'nav.curriculum', teach: 'nav.class', lab: 'lab.title', lesson: 'lesson.title', tree: 'tree.title',
  maps: 'maps.title', pictures: 'pics.title', ask: 'ask.title', pay: 'pay.title', admin: 'nav.admin', settings: 'nav.me',
  games: 'games.title', papers: 'papers.title', practice: 'practice.title', mock: 'mock.title', review: 'nav.review', scores: 'scores.title', tools: 'tools.title', helpers: 'helpers.title',
};

// The ribbon: one scrolling strip of photo chips with every place this user can go, grouped by role.
function ribbonItems() {
  const papers = state.settings['papers.enabled'] !== false;
  return allRibbon().filter((k) => papers || k !== 'papers');
}
function allRibbon() {
  if (!state.me) return [];
  if (state.me.user.secret_kind === 'pin') return ['', 'games', 'practice', 'mock', 'papers', 'scores', 'helpers', 'library', 'ask', 'pictures', 'maps', 'tree', 'lab', 'settings'];
  const items = [''];
  if (isTeacher()) items.push('teach', 'tools', 'scores');
  items.push('curriculum', 'library', 'practice', 'mock', 'papers', 'games', 'helpers');
  if (!isTeacher()) items.push('scores', 'pay');
  items.push('lab', 'maps', 'pictures', 'tree');
  if (isAdmin()) items.push('review', 'admin');
  return [...items, 'settings'];
}

let hopped = false; // the name hops in once per visit, not on every page
function drawChrome(route) {
  const langs = state.settings['ui.languages'] || ['si', 'en'];
  // Logo badge plus the name, one letter per span so the letters can bounce in and shimmer.
  const letters = [...t('app.name')].map((c, i) => (c === ' ' ? ' ' : `<span style="--i:${i}">${esc(c)}</span>`)).join('');
  $('#top').innerHTML = html`<a class="brand" href="#/" aria-label="${t('app.name')}"><img src="/logo.svg" alt="" width="36" height="36"><span class="word ${hopped ? '' : 'hop'}" aria-hidden="true">${raw(letters)}</span></a>
    <div class="seg" role="group" aria-label="${t('lang.choose')}">${langs.map((l) =>
      raw(html`<button type="button" data-lang="${l}" aria-pressed="${l === lang}">${t(`lang.${l}`)}</button>`))}</div>
    ${state.realAdmin ? raw(html`<select id="view-as" aria-label="${t('viewAs.label')}" style="width:auto;min-height:40px">${['', ...viewAsOptions()].map((v) =>
      raw(html`<option value="${v}" ${raw((sessionStorage.getItem(VIEW) || '') === v ? 'selected' : '')}>${v ? (v.startsWith('student') ? t('viewAs.student', { n: v.split(':')[1] }) : t(`role.${v}`)) : t('viewAs.me')}</option>`))}</select>`) : ''}
    ${state.me ? raw(html`<a class="icon-btn" href="#/switch" title="${t('nav.switch')}" aria-label="${t('nav.switch')}">${icon.swap}</a>`) : ''}`;
  hopped = true;
  const va = $('#view-as'); if (va) va.onchange = () => setViewAs(va.value);
  $('#top').querySelectorAll('[data-lang]').forEach((b) => (b.onclick = async () => { await loadLang(b.dataset.lang); render(); }));
  const here = `#/${route}`;
  const rb = $('#ribbon');
  rb.innerHTML = ribbonItems().map((k) => html`<a href="#/${k}" ${raw((k === route || (k === 'teach' && route === 'class')) ? 'aria-current="page"' : '')}>
    <img src="${PICS}${PHOTO[k]}.jpg?v=2" alt="" width="40" height="40" loading="lazy"><span>${t(LABEL[k])}</span></a>`).join('');
  rb.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  $('#nav').innerHTML = navItems().map(([href, ic, key]) => {
    const cur = href === '#/' ? route === '' : here.startsWith(href);
    return html`<a href="${href}" ${raw(cur ? 'aria-current="page"' : '')}>${ic}<span>${t(key)}</span></a>`;
  }).join('');
}

let renderSeq = 0;
export async function render() {
  const seq = ++renderSeq;
  closeSheet();
  const [route = '', ...args] = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
  if (!state.me && !PUBLIC.has(route)) return go('#/login');
  // #/login/add signs a second account in on this device; the first stays in the switcher.
  if (state.me && PUBLIC.has(route) && args[0] !== 'add') return go('#/');
  let view = ROUTES[route] ?? 'home';
  if (route === 'papers' && state.settings['papers.enabled'] === false) view = 'home';
  if (featureOff(route)) { view = 'home'; toast(t('feature.off')); }
  if (view === 'home') view = state.me.user.secret_kind === 'pin' ? 'home-student' : isTeacher() ? 'home-teacher' : 'home-parent';
  document.documentElement.classList.toggle('sb', ['smartboard', 'remote', 'join'].includes(route));
  drawChrome(route);
  const main = $('#main');
  document.body.classList.toggle('viewing-as', !!state.me?.viewAs);
  try {
    const mod = await import(`./views/${view}.js`);
    if (seq !== renderSeq) return;
    main.innerHTML = '';
    await mod.default({ main, args, route, state, go, refreshMe, render, isChild, isAdmin, isTeacher });
    // Page title banner with the page's photo (home pages have their own greeting banner).
    const h1 = route && PHOTO[route] && main.querySelector('h1');
    if (h1) { h1.classList.add('banner'); h1.style.setProperty('--photo', `url(${PICS}${PHOTO[route]}.jpg?v=2)`); }
    main.classList.remove('fade'); void main.offsetWidth; main.classList.add('fade');
    if (route === '') tour(state.me.user.id);
  } catch (e) {
    console.error(e);
    // Session ended (signed out on another tab, or expired): back to sign-in, not an error card.
    if (e?.status === 401) { state.me = null; applyTheme(); return go('#/login'); }
    main.innerHTML = html`<div class="card empty"><p>${t(e?.status === 0 ? 'err.offline' : 'err.generic')}</p><button class="btn" onclick="location.reload()">${t('act.retry')}</button></div>`;
  }
  if (seq === renderSeq) document.title = `${t('app.name')}`;
}

async function boot() {
  // Maintenance notice from the admin panel (Settings > Public website), shown above every screen.
  api('GET', '/api/public/site').then((c) => {
    const m = c['site.maintenance.enabled'] && String(c['site.maintenance.message'] || '').trim();
    if (m) { const d = document.createElement('div'); d.className = 'maint'; d.setAttribute('role', 'status'); d.textContent = m; document.body.prepend(d); }
  }).catch(() => {});
  const stored = localStorage.getItem('lang');
  await loadLang(stored || 'si');
  await refreshMe().catch(() => (state.me = null));
  if (state.me && !stored && state.me.user.lang !== 'si') await loadLang(state.me.user.lang);
  window.addEventListener('hashchange', render);
  render();
}
boot();
export { state, esc };
