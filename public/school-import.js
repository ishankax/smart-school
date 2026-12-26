// Reads a list of schools from an Excel (.xlsx) or CSV file, in the browser. Throws Error('import.<why>') when it cannot.
const clean = (v) => String(v ?? '').normalize('NFC').split(/\s+/).filter(Boolean).join(' ');

/** CSV text as [{ n: line, cells }]. The separator (comma, semicolon or tab) is the commonest one in the first line. */
export function parseCsv(text) {
  const first = text.split(/\r?\n/, 1)[0];
  const sep = [',', ';', '\t'].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const rows = [];
  let cells = [], v = '', quoted = false, n = 1, start = 1;
  const endRow = () => { cells.push(v); rows.push({ n: start, cells }); cells = []; v = ''; start = n + 1; };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { v += '"'; i++; }
      else if (c === '"') quoted = false;
      else { if (c === '\n') n++; v += c; }
    } else if (c === '"' && v === '') quoted = true;
    else if (c === sep) { cells.push(v); v = ''; }
    else if (c === '\n') { endRow(); n++; }
    else if (c !== '\r') v += c;
  }
  if (v || cells.length) endRow();
  return rows;
}

// The files inside a zip, unpacked on request: read(name) gives the text, or '' when there is no such file.
function unzip(buf) {
  const d = new DataView(buf), files = new Map();
  let end = buf.byteLength - 22;
  while (end >= 0 && d.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error('import.unreadable');
  for (let i = 0, p = d.getUint32(end + 16, true); i < d.getUint16(end + 10, true); i++) {
    const len = d.getUint16(p + 28, true);
    files.set(new TextDecoder().decode(new Uint8Array(buf, p + 46, len)), { method: d.getUint16(p + 10, true), size: d.getUint32(p + 20, true), at: d.getUint32(p + 42, true) });
    p += 46 + len + d.getUint16(p + 30, true) + d.getUint16(p + 32, true);
  }
  return async (name) => {
    const f = files.get(name);
    if (!f) return '';
    const body = new Uint8Array(buf, f.at + 30 + d.getUint16(f.at + 26, true) + d.getUint16(f.at + 28, true), f.size);
    return new Response(f.method === 0 ? body : new Blob([body]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
  };
}

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const unxml = (s) => s.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (m, h, d, k) => (h ? String.fromCodePoint(parseInt(h, 16)) : d ? String.fromCodePoint(Number(d)) : NAMED[k] ?? m));
const attr = (tag, name) => unxml(new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1] ?? '');
const tags = (xml, name) => [...xml.matchAll(new RegExp(`<(?:\\w+:)?${name}(\\s[^>]*?)?(?:/>|>([\\s\\S]*?)</(?:\\w+:)?${name}>)`, 'g'))].map((m) => ({ head: m[1] || '', body: m[2] || '' }));
// All text of a cell, without the pronunciation guides Excel can store beside it (rPh).
const textOf = (xml) => tags(xml.replace(/<(?:\w+:)?rPh[\s\S]*?<\/(?:\w+:)?rPh>/g, ''), 't').map((x) => unxml(x.body)).join('');

/** The first sheet of an .xlsx file as [{ n: row number, cells }]. */
export async function readXlsx(buf) {
  const read = unzip(buf);
  const id = attr(tags(await read('xl/workbook.xml'), 'sheet')[0]?.head ?? '', '(?:\\w+:)?id');
  const target = attr(tags(await read('xl/_rels/workbook.xml.rels'), 'Relationship').find((x) => attr(x.head, 'Id') === id)?.head ?? '', 'Target');
  const sheet = await read(target.startsWith('/') ? target.slice(1) : `xl/${target}`);
  if (!sheet) throw new Error('import.unreadable');
  const shared = tags(await read('xl/sharedStrings.xml'), 'si').map((x) => textOf(x.body));
  return tags(sheet, 'row').map((row, k) => {
    const cells = [];
    for (const c of tags(row.body, 'c')) {
      const col = [...attr(c.head, 'r').replace(/\d/g, '')].reduce((a, l) => a * 26 + l.charCodeAt(0) - 64, 0);
      const type = attr(c.head, 't'), v = unxml(tags(c.body, 'v')[0]?.body ?? '');
      cells[col ? col - 1 : cells.length] = type === 's' ? shared[Number(v)] : type === 'inlineStr' ? textOf(c.body) : v;
    }
    return { n: Number(attr(row.head, 'r')) || k + 1, cells };
  });
}

const FUNDING = [['government', /^(gov|state|national|provincial|රජ|அரசு)/i], ['private', /^(priv|පෞද්|தனியார்)/i]];

/**
 * Finds the columns by their headings and sorts the rows: `schools` to register, `twins` (a name already seen higher
 * up) and `bad` (each with the reason: name, long, letters, funding). An empty funding cell means government.
 */
export function toSchools(rows) {
  const heads = (r) => Array.from(r.cells, (c) => clean(c).toLowerCase());
  const isSi = (h) => /sinhala|සිංහල|சிங்கள/.test(h);
  const isEn = (h) => !isSi(h) && /english|ඉංග්‍රීසි|ஆங்கில|^(school|school name|name|name of (the )?school)$/.test(h);
  const at = rows.slice(0, 10).findIndex((r) => heads(r).some(isEn));
  if (at < 0) throw new Error('import.noName');
  const h = heads(rows[at]), en = h.findIndex(isEn), si = h.findIndex(isSi);
  const fu = h.findIndex((x) => /^fund|^පාසල් වර්ගය$|^பாடசாலை வகை$/.test(x));
  const out = { schools: [], twins: [], bad: [] }, seen = new Set();
  for (const { n, cells } of rows.slice(at + 1)) {
    const nameEn = clean(cells[en]), nameSi = si < 0 ? '' : clean(cells[si]), given = fu < 0 ? '' : clean(cells[fu]);
    if (!nameEn && !nameSi && !given) continue;
    const funding = given ? FUNDING.find(([, re]) => re.test(given))?.[0] : 'government';
    const why = !nameEn ? 'name' : [nameEn, nameSi].some((x) => [...x].length > 120) ? 'long' : [nameEn, nameSi].some((x) => /\?\?|\ufffd/.test(x)) ? 'letters' : !funding ? 'funding' : '';
    const key = nameEn.toLowerCase();
    if (why) out.bad.push({ n, nameEn: nameEn || nameSi, why });
    else if (seen.has(key)) out.twins.push({ n, nameEn });
    else { seen.add(key); out.schools.push({ n, nameEn, nameSi, funding }); }
  }
  if (!out.schools.length && !out.bad.length) throw new Error('import.empty');
  return out;
}

/** A chosen file (File or Blob) as toSchools() gives it. */
export async function readSchools(file) {
  if (file.size > 5e6) throw new Error('import.big');
  const buf = await file.arrayBuffer(), b = new Uint8Array(buf);
  if (b[0] === 0x50 && b[1] === 0x4b) return toSchools(await readXlsx(buf).catch(() => { throw new Error('import.unreadable'); }));
  if (b[0] === 0xd0 && b[1] === 0xcf) throw new Error('import.unreadable'); // the old .xls format, or a password
  let text;
  try { text = new TextDecoder(b[0] === 0xff && b[1] === 0xfe ? 'utf-16le' : 'utf-8', { fatal: true }).decode(buf); } catch { throw new Error('import.unreadable'); }
  return toSchools(parseCsv(text));
}
