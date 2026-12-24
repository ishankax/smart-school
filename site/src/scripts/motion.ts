// Scroll and entrance animation (GSAP + ScrollTrigger + SplitText, Lenis smooth scroll). Loaded after first paint.
// Content is visible without it. Sinhala and Tamil are split by word only: splitting letters breaks their joined
// letters. Lite mode (slow or low-memory phone) keeps the animations but drops smooth scroll and parallax.
const root = document.documentElement;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lite = root.classList.contains('lite');
const latin = root.lang === 'en';

function pending() {
  const h = innerHeight;
  const els = [...document.querySelectorAll<HTMLElement>('[data-reveal]')].filter((e) => e.getBoundingClientRect().top > h * 0.9);
  els.forEach((e) => e.classList.add('is-pending'));
  return els;
}

async function start() {
  if (reduce) return;
  const els = pending();
  const [{ gsap }, { ScrollTrigger }, { SplitText }] = await Promise.all([import('gsap'), import('gsap/ScrollTrigger'), import('gsap/SplitText')]);
  gsap.registerPlugin(ScrollTrigger, SplitText);
  if (!lite) {
    const Lenis = (await import('lenis')).default;
    const lenis = new Lenis({ lerp: 0.12, anchors: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  // Hero headline: words (or letters in English) rise in.
  document.querySelectorAll<HTMLElement>('[data-split]').forEach((h) => {
    const s = SplitText.create(h, { type: latin ? 'words,chars' : 'words', mask: 'words' });
    gsap.from(latin ? s.chars : s.words, { yPercent: 110, opacity: 0, duration: 0.7, ease: 'back.out(1.6)', stagger: latin ? 0.012 : 0.05 });
  });
  gsap.from('[data-hero-in]', { y: 30, opacity: 0, duration: 0.8, ease: 'power3.out', stagger: 0.1, delay: 0.15 });
  // Reveal on scroll, staggered inside groups. IntersectionObserver fires even when the page jumps (links,
  // search results, restored scroll), so nothing can stay hidden; a timer shows anything left after 4 s anyway.
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    io.unobserve(e.target);
    const el = e.target as HTMLElement;
    const kids = el.matches('[data-stagger]') ? el.children : null;
    el.classList.remove('is-pending');
    gsap.from(kids || el, { y: 28, opacity: 0, duration: 0.7, ease: 'power3.out', stagger: kids ? 0.08 : 0, clearProps: 'all' });
  }), { rootMargin: '0px 0px -8% 0px' });
  els.forEach((el) => io.observe(el));
  const fmt = new Intl.NumberFormat(root.lang + '-LK');
  const cio = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    cio.unobserve(e.target);
    const el = e.target as HTMLElement, o = { v: 0 };
    gsap.to(o, { v: Number(el.dataset.count), duration: 1.6, ease: 'power2.out', onUpdate: () => { el.textContent = fmt.format(Math.round(o.v)) + '+'; } });
  }));
  document.querySelectorAll<HTMLElement>('[data-count]').forEach((el) => cio.observe(el));
  setTimeout(() => document.querySelectorAll('.is-pending').forEach((e) => { const r = e.getBoundingClientRect(); if (r.top < innerHeight) e.classList.remove('is-pending'); }), 4000);
  // Home tour: show the screenshot of the step in the middle of the screen.
  const shots = document.querySelectorAll<HTMLElement>('[data-tour-shot]');
  document.querySelectorAll<HTMLElement>('[data-tour-step]').forEach((step) => {
    ScrollTrigger.create({ trigger: step, start: 'top 60%', end: 'bottom 40%', onToggle: (s) => {
      if (!s.isActive) return;
      shots.forEach((sh) => gsap.to(sh, { opacity: sh.dataset.tourShot === step.dataset.tourStep ? 1 : 0, scale: sh.dataset.tourShot === step.dataset.tourStep ? 1 : 0.94, duration: 0.5 }));
    } });
  });
  if (!lite) {
    document.querySelectorAll<HTMLElement>('[data-parallax]').forEach((el) => {
      gsap.to(el, { yPercent: Number(el.dataset.parallax || 12), ease: 'none', scrollTrigger: { trigger: el.parentElement, scrub: true } });
    });
    // Screens tilt gently as they scroll past.
    document.querySelectorAll<HTMLElement>('[data-tilt]').forEach((el) => {
      gsap.fromTo(el, { rotate: -3, y: 40 }, { rotate: 2, y: -20, ease: 'none', scrollTrigger: { trigger: el, scrub: true } });
    });
  }
}
const go = () => start().catch(() => document.querySelectorAll('.is-pending').forEach((e) => e.classList.remove('is-pending')));
if (document.readyState === 'complete') setTimeout(go, 50); else addEventListener('load', () => setTimeout(go, 50), { once: true });
