// Public page (no sign-in) that tells people how to delete their account: Google Play's account deletion URL.
import { html } from './ui.js';
import { loadLang } from './i18n.js';

const q = new URLSearchParams(location.search);
const want = ['si', 'en', 'ta'].includes(q.get('lang')) ? q.get('lang') : (navigator.language || 'si').slice(0, 2);
await loadLang(['si', 'en', 'ta'].includes(want) ? want : 'si');
const { t, lang } = await import('./i18n.js');
document.documentElement.lang = lang;
document.title = t('delpage.title');
document.querySelector('#main').innerHTML = html`<div class="card stack" style="max-width:560px;margin:24px auto">
  <h1>${t('delpage.title')}</h1>
  <p>${t('delpage.app')}</p><p>${t('delpage.web')}</p><p>${t('delpage.child')}</p>
  <p class="soft">${t('delpage.what')}</p><p class="small">${t('delpage.locked')}</p>
  <p class="row"><a class="btn" href="/app/#/settings">${t('del.title')}</a> <a href="/app/#/reset">${t('reset.link')}</a></p>
  <p class="small"><a href="?lang=si">සිංහල</a> · <a href="?lang=en">English</a> · <a href="?lang=ta">தமிழ்</a></p></div>`;
