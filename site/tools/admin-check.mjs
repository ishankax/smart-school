// Admin panel check on the LOCAL dev server: signs in as a local platform admin (made by the caller in local D1),
// opens Settings, Security and Emails, searches settings, changes one public setting and reads it back from
// /api/public/site. Usage: node tools/admin-check.mjs <phone> <password>
import { chromium } from '/home/dev/tools/pw/node_modules/playwright-core/index.mjs';
const B = 'http://127.0.0.1:8798';
const [phone, password] = process.argv.slice(2);
const browser = await chromium.launch({ headless: true });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(String(e).slice(0, 160)));
await page.goto(B + '/app/');
const login = await (await page.request.post(B + '/api/auth/login', { data: { identifier: phone, secret: password }, headers: { origin: B } })).json();
console.log('login', !!login.token);
await page.goto(B + '/app/#/admin/settings', { waitUntil: 'networkidle' });
await page.waitForSelector('#sf-1', { timeout: 15000 });
const count = await page.locator('.list > div').count();
await page.fill('#sf-1', 'google');
await page.waitForTimeout(300);
const visible = await page.locator('.list > div:not([hidden])').count();
await page.screenshot({ path: '/tmp/admin-search.png' });
// Change a public setting through the panel's own input and read it back.
await page.fill('#sf-1', 'support hours');
const input = page.locator('[data-k="site.contact.hours"]');
await input.fill('Mon to Fri, 8.30am to 4.30pm');
await input.dispatchEvent('change');
await page.waitForTimeout(1500);
const pub = await (await page.request.get(B + '/api/public/site')).json();
console.log('rows', count, 'google matches', visible, 'hours now:', pub['site.contact.hours']);
await page.goto(B + '/app/#/admin/security', { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);
console.log('security settings shown', await page.locator('#sec-set .list > div').count());
await page.goto(B + '/app/#/admin/mail', { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);
console.log('mail tab', (await page.locator('#ml').innerText()).slice(0, 80).replace(/\s+/g, ' '));
console.log('errors', errs);
await browser.close();
