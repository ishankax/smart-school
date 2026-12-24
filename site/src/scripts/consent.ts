// Cookie banner, marketing tags and the admin-panel settings for the public site. Everything here comes from
// GET /api/public/site at runtime (admin panel > Settings > Public website), so IDs and texts change without a
// rebuild. Cookie tags (GA4, GTM, Google Ads, Meta, Microsoft UET, Clarity, TikTok, LinkedIn) load only after
// "Accept" (unless the admin switched consent off), only on the public site; the children's app never loads this.
import fallback from '../data/analytics.json';
type Cfg = Record<string, any>;
type Choice = 'all' | 'needed';
const KEY = 'consent.v1';
const w = window as any;
const lang = document.documentElement.lang as 'si' | 'en' | 'ta';
const add = (src: string, attrs: Record<string, string> = {}) => {
  const s = document.createElement('script'); s.async = true; s.src = src;
  Object.entries(attrs).forEach(([k, v]) => s.setAttribute(k, v)); document.head.appendChild(s); return s;
};
const id = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const safe = (v: string) => /^[A-Za-z0-9_\-.]{1,64}$/.test(v); // tag IDs are plain tokens

async function config(): Promise<Cfg> {
  try {
    const r = await fetch('/api/public/site', { credentials: 'omit' });
    if (r.ok) return await r.json();
  } catch {}
  return {};
}

function tags(c: Cfg) {
  const ga = id(c['site.analytics.ga4']) || fallback.ga4, gtm = id(c['site.analytics.gtm']), ads = id(c['site.analytics.googleAds']);
  if ((ga && safe(ga)) || (ads && safe(ads))) {
    w.dataLayer = w.dataLayer || []; w.gtag = function () { w.dataLayer.push(arguments); };
    w.gtag('consent', 'default', { ad_storage: 'granted', analytics_storage: 'granted', ad_user_data: 'granted', ad_personalization: 'denied' });
    w.gtag('js', new Date());
    if (ga && safe(ga)) w.gtag('config', ga, { anonymize_ip: true });
    if (ads && safe(ads)) w.gtag('config', ads);
    add(`https://www.googletagmanager.com/gtag/js?id=${ga && safe(ga) ? ga : ads}`);
  }
  if (gtm && safe(gtm)) {
    w.dataLayer = w.dataLayer || []; w.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
    add(`https://www.googletagmanager.com/gtm.js?id=${gtm}`);
  }
  const fb = id(c['site.analytics.metaPixel']) || fallback.metaPixel;
  if (fb && safe(fb)) {
    const f: any = (w.fbq = function () { f.callMethod ? f.callMethod.apply(f, arguments) : f.queue.push(arguments); });
    if (!w._fbq) w._fbq = f; f.push = f; f.loaded = true; f.version = '2.0'; f.queue = [];
    add('https://connect.facebook.net/en_US/fbevents.js'); w.fbq('init', fb); w.fbq('track', 'PageView');
  }
  const uet = id(c['site.analytics.bingUet']) || fallback.bingUet;
  if (uet && safe(uet)) {
    w.uetq = w.uetq || [];
    const s = add('https://bat.bing.com/bat.js');
    s.onload = () => { const o: any = { ti: uet, enableAutoSpaTracking: true }; o.q = w.uetq; w.uetq = new w.UET(o); w.uetq.push('pageLoad'); };
  }
  const cl = id(c['site.analytics.clarity']) || fallback.clarity;
  if (cl && safe(cl)) {
    w.clarity = w.clarity || function () { (w.clarity.q = w.clarity.q || []).push(arguments); };
    add(`https://www.clarity.ms/tag/${cl}`);
  }
  const tt = id(c['site.analytics.tiktok']);
  if (tt && safe(tt)) {
    w.TiktokAnalyticsObject = 'ttq'; const q: any = (w.ttq = w.ttq || []);
    ['page', 'track', 'identify', 'instances', 'debug', 'on', 'off', 'once', 'ready', 'alias', 'group', 'enableCookie', 'disableCookie'].forEach((m) => { q[m] = (...a: any[]) => q.push([m, ...a]); });
    add(`https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=${tt}&lib=ttq`); q.page();
  }
  const li = id(c['site.analytics.linkedin']);
  if (li && /^\d{1,12}$/.test(li)) { w._linkedin_partner_id = li; w._linkedin_data_partner_ids = [li]; add('https://snap.licdn.com/li.lms-analytics/insight.min.js'); }
}

/** Sends a conversion-style event to every loaded tag (sign-up and "open the app" buttons use data-track). */
export function track(name: string) {
  w.gtag?.('event', name); w.fbq?.('trackCustom', name); w.uetq?.push?.('event', name, {}); w.clarity?.('event', name); w.ttq?.track?.(name);
}

const el = (tag: string, cls: string, html = '') => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; return e; };
const text = (s: string) => s.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
const link = (u: string) => (/^https:\/\//.test(u) ? u : '');

/** Banner, maintenance notice, WhatsApp button, social links, app badge, contact details, home sections. */
function apply(c: Cfg) {
  const banner = id(c[`site.banner.${lang}`]) || id(c['site.banner.en']);
  if (c['site.banner.enabled'] && banner) {
    const tone = { info: 'bg-teal-600', success: 'bg-green-600', warning: 'bg-orange-500' }[c['site.banner.tone'] as string] || 'bg-teal-600';
    const href = link(id(c['site.banner.link']));
    const b = el(href ? 'a' : 'div', `block ${tone} px-4 py-2 text-center text-sm font-extrabold text-white`, text(banner));
    if (href) (b as HTMLAnchorElement).href = href;
    document.body.prepend(b);
  }
  if (c['site.maintenance.enabled'] && id(c['site.maintenance.message'])) document.body.prepend(el('div', 'bg-ink px-4 py-2 text-center text-sm font-bold text-white', text(id(c['site.maintenance.message']))));
  const wa = id(c['site.contact.whatsapp']).replace(/\D/g, '');
  if (wa.length >= 9) {
    const a = el('a', 'fixed bottom-5 left-5 z-30 grid h-14 w-14 place-items-center rounded-full bg-green-600 text-2xl text-white shadow-xl transition hover:scale-110', '💬') as HTMLAnchorElement;
    a.href = `https://wa.me/${wa}`; a.target = '_blank'; a.rel = 'noopener'; a.setAttribute('aria-label', 'WhatsApp'); a.dataset.track = 'whatsapp_click';
    a.addEventListener('click', () => track('whatsapp_click'));
    document.body.append(a);
  }
  const social = [['facebook', 'Facebook'], ['youtube', 'YouTube'], ['tiktok', 'TikTok'], ['instagram', 'Instagram'], ['linkedin', 'LinkedIn'], ['x', 'X'], ['whatsappChannel', 'WhatsApp']]
    .map(([k, n]) => [link(id(c[`site.social.${k}`])), n]).filter(([u]) => u);
  const box = document.getElementById('social');
  if (box && social.length) box.innerHTML = social.map(([u, n]) => `<a class="chip !bg-white/10 !text-white" href="${text(u)}" target="_blank" rel="noopener">${n}</a>`).join('');
  const play = link(id(c['site.app.playStore']));
  document.querySelectorAll<HTMLAnchorElement>('[data-play]').forEach((a) => { if (play) { a.href = play; a.hidden = false; } });
  const contact = document.getElementById('contact-extra');
  if (contact) {
    const rows = [['📞', id(c['site.contact.phone'])], ['🕘', id(c['site.contact.hours'])], ['📍', id(c['site.contact.address'])], ['💬', wa ? `+${wa}` : '']].filter(([, v]) => v);
    if (rows.length) contact.innerHTML = rows.map(([i, v]) => `<p class="flex items-center gap-2 text-lg font-bold"><span>${i}</span>${text(v)}</p>`).join('');
  }
  for (const s of ['tour', 'stats', 'blog', 'faq', 'catalogue']) if (c[`site.home.${s}`] === false) document.querySelectorAll(`[data-section="${s}"]`).forEach((e) => e.remove());
  return c;
}

const banner = document.getElementById('consent');
config().then((c) => {
  apply(c);
  const anyTag = ['ga4', 'gtm', 'googleAds', 'metaPixel', 'bingUet', 'clarity', 'tiktok', 'linkedin'].some((k) => id(c[`site.analytics.${k}`])) || fallback.ga4 || fallback.metaPixel || fallback.bingUet || fallback.clarity;
  const saved = localStorage.getItem(KEY) as Choice | null;
  if (c['site.consent.required'] === false || saved === 'all') tags(c);
  else if (!saved && anyTag && banner) setTimeout(() => banner.removeAttribute('hidden'), 1200);
  const decide = (choice: Choice) => { localStorage.setItem(KEY, choice); banner?.setAttribute('hidden', ''); if (choice === 'all') tags(c); };
  banner?.querySelector('[data-accept]')?.addEventListener('click', () => decide('all'));
  banner?.querySelector('[data-reject]')?.addEventListener('click', () => decide('needed'));
});
document.querySelectorAll('[data-consent-open]').forEach((b) => b.addEventListener('click', (e) => { e.preventDefault(); banner?.removeAttribute('hidden'); }));
// UTM and click ids survive into the app sign-up (stored for the session; the app may read them later).
const q = new URLSearchParams(location.search);
const utm = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'gclid', 'fbclid', 'msclkid', 'ttclid'].filter((k) => q.get(k)).map((k) => [k, q.get(k)!]);
if (utm.length) sessionStorage.setItem('utm', JSON.stringify(Object.fromEntries(utm)));
document.querySelectorAll<HTMLElement>('[data-track]').forEach((e) => e.addEventListener('click', () => track(e.dataset.track!)));
