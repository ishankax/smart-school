// Contact sheet of images for review. Usage: node tools/sheet.mjs <out.jpg> <tileWidth> <file>...
import sharp from 'sharp';
const [out, tw, ...files] = process.argv.slice(2);
const W = Number(tw), cols = Math.min(files.length, 8);
const tiles = await Promise.all(files.map((f) => sharp(f).resize(W).toBuffer({ resolveWithObject: true })));
const rowH = [];
tiles.forEach((t, i) => { const r = Math.floor(i / cols); rowH[r] = Math.max(rowH[r] || 0, t.info.height); });
const tops = rowH.map((_, r) => rowH.slice(0, r).reduce((a, b) => a + b + 8, 0));
const comp = tiles.map((t, i) => ({ input: t.data, left: (i % cols) * (W + 8), top: tops[Math.floor(i / cols)] }));
const H = tops[tops.length - 1] + rowH[rowH.length - 1];
const buf = await sharp({ create: { width: cols * (W + 8), height: H, channels: 3, background: '#fff' } }).composite(comp).png().toBuffer();
await sharp(buf).jpeg({ quality: 68 }).toFile(out);
console.log(out);
