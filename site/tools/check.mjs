// Public site check (claude-ct, local dev server or a pinned live host): console errors, sideways scroll, broken
// images, request weight. Usage: node tools/check.mjs <base> <path>...   (SHOT=1 saves phone screenshots in /tmp)
import { chromium } from '/home/dev/tools/pw/node_modules/playwright-core/index.mjs';
const [B, ...pages] = process.argv.slice(2);
// RESOLVE=104.21.18.78 pins eschool.edu.lk (LAN DNS caches can still hold old answers).
const args = process.env.RESOLVE ? [`--host-resolver-rules=MAP eschool.edu.lk ${process.env.RESOLVE}`] : [];
const browser = await chromium.launch({ headless: true, args });
let bad = 0;
for (const [w, h] of [[390, 844], [1280, 800]]) {
  const c = await browser.newContext({ viewport: { width: w, height: h } });
  for (const p of pages) {
    const pg = await c.newPage();
    const errs = [];
    let bytes = 0, reqs = 0;
    pg.on('pageerror', (e) => errs.push(String(e).slice(0, 160)));
    pg.on('requestfailed', (r) => errs.push(`FAILED ${r.url().slice(0, 80)} ${r.failure()?.errorText || ''}`));
    pg.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); });
    pg.on('response', (r) => { reqs++; bytes += Number(r.headers()['content-length'] || 0); if (r.status() >= 400 && r.url() !== B + p) errs.push(`${r.status()} ${r.url().slice(-70)}`); });
    const res = await pg.goto(B + p, { waitUntil: 'networkidle' }).catch((e) => ({ status: () => String(e).slice(0, 60) }));
    await pg.waitForTimeout(1000);
    // Scroll through like a visitor, so scroll-triggered sections have revealed before the capture.
    await pg.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); } scrollTo(0, 0); });
    await pg.waitForTimeout(1200);
    const r = await pg.evaluate(() => ({
      wide: document.documentElement.scrollWidth,
      broken: [...document.images].filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.src.slice(-60)).slice(0, 3),
      h1: (document.querySelector('h1')?.innerText || '').slice(0, 50),
      height: document.body.scrollHeight,
    }));
    const issues = [r.wide > w ? `WIDE ${r.wide}` : '', r.broken.length ? `BROKEN ${r.broken.join(',')}` : '', errs.length ? `ERR ${errs.join(' | ')}` : ''].filter(Boolean);
    if (issues.length) bad++;
    console.log(`${w} ${res.status()} ${p} h=${r.height} reqs=${reqs} kb=${Math.round(bytes / 1024)} "${r.h1}" ${issues.join(' ')}`);
    if (w === 390 && process.env.SHOT) await pg.screenshot({ path: `/tmp/pg${p.replace(/\W+/g, '_')}.png`, fullPage: true });
    await pg.close();
  }
  await c.close();
}
await browser.close();
console.log(bad ? `check: ${bad} page(s) with issues` : 'check: all clean');
