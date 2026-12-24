// Header menu (phone drawer, features mega menu), language memory, share buttons, screenshot carousel.
const html = document.documentElement;
const drawer = document.getElementById('drawer');
document.querySelectorAll('[data-drawer-open]').forEach((b) => b.addEventListener('click', () => { drawer?.removeAttribute('hidden'); document.body.style.overflow = 'hidden'; drawer?.querySelector<HTMLElement>('a,button')?.focus(); }));
document.querySelectorAll('[data-drawer-close]').forEach((b) => b.addEventListener('click', () => { drawer?.setAttribute('hidden', ''); document.body.style.overflow = ''; }));
addEventListener('keydown', (e) => { if (e.key === 'Escape') { drawer?.setAttribute('hidden', ''); document.body.style.overflow = ''; document.querySelectorAll('[data-mega][open]').forEach((d) => d.removeAttribute('open')); } });
document.addEventListener('click', (e) => document.querySelectorAll<HTMLDetailsElement>('[data-mega][open]').forEach((d) => { if (!d.contains(e.target as Node)) d.open = false; }));
// Remember the language (the Worker reads the cookie on "/"; the app reads localStorage "lang").
document.querySelectorAll<HTMLAnchorElement>('[data-lang-to]').forEach((a) => a.addEventListener('click', () => {
  const l = a.dataset.langTo!; document.cookie = `lang=${l};path=/;max-age=31536000;samesite=lax`; try { localStorage.setItem('lang', l); } catch {}
}));
document.cookie = `lang=${html.lang};path=/;max-age=31536000;samesite=lax`;
// Native share where it exists (most Android phones), else the WhatsApp link stays.
document.querySelectorAll<HTMLButtonElement>('[data-share]').forEach((b) => {
  if (!navigator.share) return;
  b.hidden = false;
  b.addEventListener('click', () => navigator.share({ title: document.title, url: location.href }).catch(() => {}));
});
// Screenshot carousels (Embla), only where there is one and only when it scrolls into view.
const car = document.querySelector<HTMLElement>('[data-carousel]');
if (car) new IntersectionObserver(async ([e], o) => {
  if (!e.isIntersecting) return; o.disconnect();
  const { default: Embla } = await import('embla-carousel');
  const api = Embla(car, { loop: true, align: 'start', dragFree: true });
  car.parentElement?.querySelector('[data-prev]')?.addEventListener('click', () => api.scrollPrev());
  car.parentElement?.querySelector('[data-next]')?.addEventListener('click', () => api.scrollNext());
}).observe(car);
// Site search (Pagefind) loads only when the search box is opened.
const sb = document.getElementById('search');
document.querySelectorAll('[data-search-open]').forEach((b) => b.addEventListener('click', async () => {
  sb?.removeAttribute('hidden');
  const box = document.getElementById('search-box');
  if (box && !box.dataset.ready) {
    box.dataset.ready = '1';
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = '/pagefind/pagefind-ui.css'; document.head.appendChild(css);
    // @ts-ignore built by pagefind after astro build
    await import(/* @vite-ignore */ '/pagefind/pagefind-ui.js');
    new (window as any).PagefindUI({ element: '#search-box', showSubResults: true, showImages: false, translations: { placeholder: box.dataset.placeholder } });
  }
  sb?.querySelector<HTMLInputElement>('input')?.focus();
}));
document.querySelectorAll('[data-search-close]').forEach((b) => b.addEventListener('click', () => sb?.setAttribute('hidden', '')));
// Service worker: caches the site shell, fonts and pictures for the next visit (not the app, not /api/).
if ('serviceWorker' in navigator && location.protocol === 'https:') addEventListener('load', () => navigator.serviceWorker.register('/site-sw.js', { scope: '/' + html.lang + '/' }).catch(() => {}));
// Lottie reward stars (dotLottie player, WASM served from this site). Only on screen, and not in lite mode: the
// player is 1.2 MB, too much for a prepaid data pack; the CSS star animation next to it stays in every mode.
document.querySelectorAll<HTMLCanvasElement>('canvas[data-lottie]').forEach((cv) => {
  if (html.classList.contains('lite') || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  new IntersectionObserver(async ([e], o) => {
    if (!e.isIntersecting) return; o.disconnect();
    const { DotLottie } = await import('@lottiefiles/dotlottie-web');
    DotLottie.setWasmUrl('/anim/dotlottie-player.wasm');
    new DotLottie({ canvas: cv, src: cv.dataset.lottie!, loop: true, autoplay: true });
  }).observe(cv);
});
// Reading progress bar, back-to-top button and the article's table of contents (current section highlighted).
const bar = document.getElementById('progress'), top = document.getElementById('totop');
let ticking = false;
addEventListener('scroll', () => {
  if (ticking) return; ticking = true;
  requestAnimationFrame(() => {
    const h = document.documentElement.scrollHeight - innerHeight;
    if (bar) bar.style.transform = `scaleX(${h > 0 ? scrollY / h : 0})`;
    top?.classList.toggle('show', scrollY > innerHeight * 1.5);
    ticking = false;
  });
}, { passive: true });
const tocLinks = document.querySelectorAll<HTMLAnchorElement>('[data-toc]');
if (tocLinks.length) {
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) tocLinks.forEach((a) => a.setAttribute('aria-current', String(a.dataset.toc === e.target.id)));
  }), { rootMargin: '-20% 0px -70% 0px' });
  tocLinks.forEach((a) => { const h = document.getElementById(a.dataset.toc!); if (h) io.observe(h); });
}
// Card spotlight: a soft glow follows the pointer (mouse and pen only, not touch).
document.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'touch') return;
  const c = (e.target as Element).closest?.('.spot') as HTMLElement | null;
  if (!c) return;
  const r = c.getBoundingClientRect();
  c.style.setProperty('--mx', `${e.clientX - r.left}px`); c.style.setProperty('--my', `${e.clientY - r.top}px`);
}, { passive: true });
