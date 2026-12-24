// Makes the share images (1200x630) for WhatsApp/Facebook/Bing previews: src/assets/og.png (all three
// languages) and og-<lang>.png. Run on claude-ct (needs the Noto Sinhala and Tamil system fonts for librsvg).
import sharp from 'sharp';
import { readFileSync } from 'node:fs';
const logo = readFileSync(new URL('../public/logo.svg', import.meta.url)).toString('base64');
const lines = {
  all: ['ස්මාර්ට් පාසල · ஸ்மார்ட் பாடசாலை', 'Textbooks, lessons, games and past papers', 'පෙළපොත් · පාඩම් · ප්‍රශ්න පත්‍ර  |  பாடநூல்கள் · பாடங்கள் · வினாத்தாள்கள்'],
  si: ['ස්මාර්ට් පාසල', 'පෙළපොත්, පාඩම්, ක්‍රීඩා සහ ප්‍රශ්න පත්‍ර', '1-5 ශ්‍රේණි · සිංහල, දෙමළ, ඉංග්‍රීසි මාධ්‍ය'],
  en: ['Smart School', 'Textbooks, lessons, games and past papers', 'Grades 1 to 5 · Sinhala, Tamil and English medium'],
  ta: ['ஸ்மார்ட் பாடசாலை', 'பாடநூல்கள், பாடங்கள், விளையாட்டுகள், வினாத்தாள்கள்', 'தரம் 1-5 · தமிழ், சிங்கள, ஆங்கில மொழிமூலம்'],
};
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
for (const [k, [a, b, c]] of Object.entries(lines)) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0e7c86"/><stop offset="1" stop-color="#063a3f"/></linearGradient></defs>
  <rect width="1200" height="630" fill="url(#g)"/>
  <circle cx="1080" cy="80" r="220" fill="#ffc93c" opacity=".35"/><circle cx="120" cy="620" r="200" fill="#4f46e5" opacity=".35"/>
  <image href="data:image/svg+xml;base64,${logo}" x="80" y="80" width="120" height="120"/>
  <text x="230" y="165" font-family="Nunito, Noto Sans" font-weight="800" font-size="72" fill="#fff">Smart School</text>
  <text x="80" y="320" font-family="Noto Sans Sinhala, Noto Sans Tamil, Noto Sans" font-weight="700" font-size="54" fill="#ffe08a">${esc(a)}</text>
  <text x="80" y="410" font-family="Noto Sans Sinhala, Noto Sans Tamil, Noto Sans" font-weight="700" font-size="40" fill="#fff">${esc(b)}</text>
  <text x="80" y="480" font-family="Noto Sans Sinhala, Noto Sans Tamil, Noto Sans" font-size="24" fill="#d3f3f3">${esc(c)}</text>
  <text x="80" y="570" font-family="Nunito, Noto Sans" font-weight="800" font-size="34" fill="#fff">eschool.edu.lk</text></svg>`;
  await sharp(Buffer.from(svg)).png({ compressionLevel: 9, palette: true }).toFile(new URL(`../src/assets/${k === 'all' ? 'og' : 'og-' + k}.png`, import.meta.url).pathname);
}
console.log('og images written');
