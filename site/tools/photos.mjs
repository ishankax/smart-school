// Stock photos for the public site, from Openverse (Wikimedia Commons, Flickr), licences that allow commercial use
// and changes. Run on claude-ct.
//   node tools/photos.mjs search <slot> "<query>" ["<query>" ...]  -> work/photos/<slot>.json + sheet <slot>.jpg
//   node tools/photos.mjs pick <slot> <n>                           -> src/assets/photos/<slot>.jpg + data/photos.json
// Every pick is looked at full size first (see the repo's stock-photo rule): country, signage, branding, composites.
import sharp from 'sharp';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
const W = new URL('../work/photos/', import.meta.url).pathname; mkdirSync(W, { recursive: true });
const OUT = new URL('../src/assets/photos/', import.meta.url).pathname; mkdirSync(OUT, { recursive: true });
const CREDITS = new URL('../src/data/photos.json', import.meta.url).pathname;
const UA = { 'User-Agent': 'eschool.edu.lk site build (info@eschool.edu.lk)' };
const get = async (u) => { for (let i = 0; i < 4; i++) { try { const r = await fetch(u, { headers: UA }); if (r.ok) return r; } catch {} await new Promise((s) => setTimeout(s, 1500 * (i + 1))); } throw new Error('fetch failed ' + u); };
const [cmd, slot, ...rest] = process.argv.slice(2);
if (cmd === 'search') {
  const seen = new Set(), items = [];
  const commons = async (q) => {
    const u = `https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=40&gsrsearch=${encodeURIComponent(q + ' filetype:bitmap')}&prop=imageinfo&iiprop=url|size|extmetadata&iiurlwidth=1600`;
    const d = await (await get(u)).json();
    return Object.values(d.query?.pages || {}).map((p) => { const ii = p.imageinfo?.[0] || {}, m = ii.extmetadata || {};
      const lic = (m.LicenseShortName?.value || '').toLowerCase();
      return { id: 'c' + p.pageid, source: 'commons', width: ii.width, height: ii.height, title: p.title.replace(/^File:/, '').replace(/\.\w+$/, ''),
        creator: (m.Artist?.value || '').replace(/<[^>]+>/g, '').trim().slice(0, 80), license: lic, license_version: '', url: ii.thumburl || ii.url, thumbnail: ii.thumburl?.replace(/\/\d+px-/, '/330px-'),
        foreign_landing_url: ii.descriptionurl, ok: /^(cc by|cc-by|cc0|public domain|pd)/.test(lic) && !/nc|nd/.test(lic) }; }).filter((r) => r.ok);
  };
  for (const q of rest) {
    if (q.startsWith('c:')) { for (const r of await commons(q.slice(2))) if (!seen.has(r.id) && (r.width || 0) >= 1000) { seen.add(r.id); items.push(r); } continue; }
    const u = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(q)}&license_type=commercial,modification&page_size=20&mature=false`;
    const d = await (await get(u)).json();
    for (const r of d.results || []) if (!seen.has(r.id) && (r.width || 0) >= 1000) { seen.add(r.id); items.push(r); }
  }
  const pick = items.slice(0, Number(process.env.N || 36));
  writeFileSync(W + slot + '.json', JSON.stringify(pick, null, 1));
  const T = 220, tiles = [];
  for (const [i, r] of pick.entries()) {
    try {
      const buf = Buffer.from(await (await get(r.thumbnail)).arrayBuffer());
      const img = await sharp(buf).resize(T, T, { fit: 'cover' }).toBuffer();
      const lab = Buffer.from(`<svg width="${T}" height="${T}"><rect width="34" height="26" fill="#000"/><text x="5" y="19" font-size="18" font-family="Noto Sans" fill="#ff0">${i}</text></svg>`);
      tiles.push({ input: await sharp(img).composite([{ input: lab }]).toBuffer(), left: (i % 6) * T, top: Math.floor(i / 6) * T });
    } catch {}
  }
  await sharp({ create: { width: 6 * T, height: Math.ceil(pick.length / 6) * T || T, channels: 3, background: '#fff' } }).composite(tiles).jpeg({ quality: 70 }).toFile(W + slot + '.jpg');
  pick.forEach((r, i) => console.log(i, r.source, `${r.width}x${r.height}`, r.license, (r.title || '').slice(0, 70)));
} else if (cmd === 'pick' || cmd === 'view') {
  const r = JSON.parse(readFileSync(W + slot + '.json'))[Number(rest[0])];
  const buf = Buffer.from(await (await get(r.url)).arrayBuffer());
  if (cmd === 'view') { await sharp(buf).resize(1100, 1100, { fit: 'inside' }).jpeg({ quality: 72 }).toFile(W + slot + '-view.jpg'); console.log(r.title, '|', r.creator, '|', r.license, r.license_version, '|', r.foreign_landing_url); process.exit(0); }
  const name = rest[1] || slot;
  // Optional crop "l,t,w,h" as fractions of the photo (to drop watermarks or edges).
  let base = sharp(buf).rotate();
  if (rest[2]) { const m = await base.metadata(); const [l, tp, w, h] = rest[2].split(',').map(Number);
    base = sharp(await base.extract({ left: Math.round(l * m.width), top: Math.round(tp * m.height), width: Math.round(w * m.width), height: Math.round(h * m.height) }).toBuffer()); }
  const img = base.resize(1600, 1600, { fit: 'inside', withoutEnlargement: true });
  const { dominant } = await img.clone().stats();
  await img.jpeg({ quality: 82, mozjpeg: true }).toFile(OUT + name + '.jpg');
  const c = existsSync(CREDITS) ? JSON.parse(readFileSync(CREDITS)) : {};
  c[name] = { title: r.title, author: r.creator || 'unknown', license: (/^(cc|public|pd)/i.test(String(r.license)) ? String(r.license).toUpperCase() : `CC ${String(r.license).toUpperCase()} ${r.license_version || ''}`).replace('PUBLIC DOMAIN', 'Public domain').trim(), source: r.foreign_landing_url, color: `rgb(${dominant.r},${dominant.g},${dominant.b})` };
  writeFileSync(CREDITS, JSON.stringify(c, null, 1) + '\n');
  console.log('picked', name, r.title);
}
