// App screenshots for the public site, taken on claude-ct against the LOCAL dev server only (never live):
// makes demo accounts with ordinary Sri Lankan names, then captures each screen in si/en/ta at phone and desktop
// sizes into src/assets/screens/<name>-<phone|desk>-<lang>.png.  Usage: node tools/screens.mjs [http://127.0.0.1:8798]
import { chromium } from '/home/dev/tools/pw/node_modules/playwright-core/index.mjs';
import { mkdirSync } from 'node:fs';
const B = process.argv[2] || 'http://127.0.0.1:8798';
if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(B)) throw new Error('screens.mjs only runs against the local dev server');
const OUT = new URL('../src/assets/screens/', import.meta.url).pathname; mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ headless: true });
const ph = () => '07' + String(Math.floor(Math.random() * 1e8)).padStart(8, '0');

async function ctx(viewport) {
  const c = await browser.newContext({ viewport, deviceScaleFactor: viewport.width < 500 ? 2 : 1, reducedMotion: 'reduce' });
  const p = await c.newPage();
  await p.goto(B + '/app/');
  return { c, p, api: async (m, path, data) => (await p.request.fetch(B + path, { method: m, data, headers: { origin: B } })).json() };
}
// Demo data (local D1): a teacher with a Grade 3 class, six pupils, a parent linked to one of them.
const tPhone = ph(), pPhone = ph();
const T = await ctx({ width: 390, height: 844 });
await T.api('POST', '/api/auth/register', { name: 'Nadeesha Fernando', phone: tPhone, password: 'demo-pass-1', lang: 'si', intent: 'teacher' });
const org = (await T.api('POST', '/api/orgs', { type: 'tuition', nameEn: 'Nadeesha Grade 3 Class', funding: 'private' })).org;
const cls = (await T.api('POST', '/api/classes', { orgId: org.id, grade: 3, name: '3A', lang: 'si' })).class;
const kids = [];
for (const [name, pin] of [['Sanduni', '2468'], ['Kavindu', '1357'], ['Tharushi', '4826'], ['Nimesh', '9753'], ['Ayesha', '3141'], ['Dinithi', '2718']]) {
  const r = await T.api('POST', '/api/children', { name, grade: 3, lang: 'si', pin });
  kids.push({ ...r.child, pin, code: r.linkCode, username: r.username });
  await T.api('POST', `/api/classes/${cls.id}/students`, { userId: r.child.id });
}
const today = (await T.api('GET', `/api/classes/${cls.id}/attendance`)).today;
await T.api('POST', `/api/classes/${cls.id}/attendance`, { day: today, marks: kids.map((k, i) => ({ userId: k.id, status: i === 3 ? 'absent' : i === 1 ? 'late' : 'present' })) });
await T.api('POST', `/api/classes/${cls.id}/notices`, { title: 'Field trip to the paddy field', body: 'Bring a hat and a water bottle.', day: today });
const P = await ctx({ width: 390, height: 844 });
await P.api('POST', '/api/auth/register', { name: 'Kumari Perera', phone: pPhone, password: 'demo-pass-1', lang: 'si', intent: 'parent' });
await P.api('POST', '/api/children/link', { linkCode: kids[0].code, relation: 'mother' });
const K = await ctx({ width: 390, height: 844 });
await K.api('POST', '/api/auth/login', { identifier: kids[0].username, secret: kids[0].pin });
for (const [g, pts] of [['maths', 8], ['spell', 4]]) await K.api('POST', '/api/scores', { game: g, points: pts, total: 10 });
await Promise.all([T.c.close(), P.c.close(), K.c.close()]);

// Which account and route each screen uses.
const unit = 'g3-mathematics-si-2018-u3';
const SHOTS = [
  ['home-student', 'kid', '#/'], ['lesson', 'kid', `#/lesson/${unit}`], ['games', 'kid', '#/games'], ['practice', 'kid', '#/practice'],
  ['explore', 'kid', '#/maps'], ['labs', 'kid', '#/lab'], ['curriculum', 'kid', '#/curriculum'], ['library', 'parent', '#/library'],
  ['papers', 'parent', '#/papers'], ['parent', 'parent', '#/'], ['phone', 'parent', '#/children'], ['settings', 'parent', '#/settings'],
  ['themes', 'kid', '#/settings'], ['teacher', 'teacher', '#/teach'], ['school', 'teacher', `#/class/${cls.id}`], ['smartboard', 'teacher', '#/tools'],
];
const login = { kid: { identifier: kids[0].username, secret: kids[0].pin }, teacher: { identifier: tPhone, secret: 'demo-pass-1' }, parent: { identifier: pPhone, secret: 'demo-pass-1' } };
let n = 0;
for (const [frame, viewport] of [['phone', { width: 390, height: 844 }], ['desk', { width: 1280, height: 800 }]]) {
  for (const who of ['kid', 'parent', 'teacher']) {
    const s = await ctx(viewport);
    await s.api('POST', '/api/auth/login', login[who]);
    // The first-run tour would cover the screen: mark it seen for this account.
    const me = await s.api('GET', '/api/me');
    await s.p.evaluate((id) => localStorage.setItem(`tour:${id}`, '1'), me.user?.id);
    // Only retake listed screens when ONLY is set (comma list), e.g. ONLY=home-student,parent
    for (const lang of ['si', 'en', 'ta']) {
      for (const [name, w, route] of SHOTS.filter((x) => x[1] === who && (!process.env.ONLY || process.env.ONLY.split(',').includes(x[0])))) {
        await s.p.evaluate((l) => localStorage.setItem('lang', l), lang);
        await s.p.goto(`${B}/app/?s=${n++}${route}`, { waitUntil: 'networkidle' }).catch(() => {});
        await s.p.waitForTimeout(1200);
        await s.p.evaluate(() => document.querySelectorAll('.tour-pop,.tour-up,[data-tour]').forEach((e) => e.remove()));
        if (name === 'themes') await s.p.locator('#look').scrollIntoViewIfNeeded().catch(() => {});
        await s.p.evaluate(() => document.querySelectorAll('[class*=tour]').forEach((e) => e.classList.contains('tour-spot') ? e.classList.remove('tour-spot') : e.remove()));
        await s.p.screenshot({ path: `${OUT}${name}-${frame}-${lang}.png` });
      }
    }
    await s.c.close();
  }
}
console.log('screens done', n);
await browser.close();
