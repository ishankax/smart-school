// Turns a tall full-page screenshot into side-by-side columns for a quick visual review.
// Usage: node tools/slices.mjs <in.png> <out.jpg> [columns=4] [width=300]
import sharp from 'sharp';
const [inp, out, cols = '4', width = '300'] = process.argv.slice(2);
const meta = await sharp(inp).metadata();
const n = Number(cols), w = Number(width);
const sliceH = Math.ceil(meta.height / n);
const scaled = Math.round((sliceH * w) / meta.width);
const parts = [];
for (let i = 0; i < n; i++) {
  const top = i * sliceH, h = Math.min(sliceH, meta.height - top);
  if (h <= 0) break;
  const buf = await sharp(inp).extract({ left: 0, top, width: meta.width, height: h }).resize(w).toBuffer();
  parts.push({ input: buf, left: i * (w + 10), top: 0 });
}
const canvas = await sharp({ create: { width: n * (w + 10), height: scaled, channels: 3, background: '#fff' } }).composite(parts).png().toBuffer();
await sharp(canvas).jpeg({ quality: 70 }).toFile(out);
console.log(out, n * (w + 10), 'x', scaled);
