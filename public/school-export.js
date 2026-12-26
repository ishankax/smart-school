// Writes the schools as an Excel (.xlsx) file, in the browser. Import schools (school-import.js) can read it back.
const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
const crc32 = (bytes) => { let c = -1; for (const b of bytes) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return ~c >>> 0; };

/** A zip file of { name: text }. */
async function zip(files) {
  const parts = [], index = [];
  let at = 0;
  for (const [path, text] of Object.entries(files)) {
    const name = new TextEncoder().encode(path), raw = new TextEncoder().encode(text);
    const body = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
    const info = new DataView(new ArrayBuffer(26)); // the fields that both headers of a file share
    [[0, 20], [4, 8], [8, 0x21], [22, name.length]].forEach(([p, v]) => info.setUint16(p, v, true)); // version, deflate, 1 Jan 1980
    [[10, crc32(raw)], [14, body.length], [18, raw.length]].forEach(([p, v]) => info.setUint32(p, v, true));
    const entry = new DataView(new ArrayBuffer(14)); // comment, disk, attributes, then where the file starts
    entry.setUint32(10, at, true);
    parts.push(Uint8Array.of(0x50, 0x4b, 3, 4), info, name, body);
    index.push(Uint8Array.of(0x50, 0x4b, 1, 2, 20, 0), info, entry, name);
    at += 30 + name.length + body.length;
  }
  const end = new DataView(new ArrayBuffer(22)), n = Object.keys(files).length;
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, n, true);
  end.setUint16(10, n, true);
  end.setUint32(12, index.reduce((a, p) => a + p.byteLength, 0), true);
  end.setUint32(16, at, true);
  return new Blob([...parts, ...index, end], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

const xml = (v) => String(v).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g, '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
// Text is stored as text, so a name that starts with = is never run as a formula.
const cell = (v, ref) => (typeof v === 'number' ? `<c r="${ref}"><v>${v}</v></c>` : v ? `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xml(v)}</t></is></c>` : '');

/** The schools (as /api/admin/orgs gives them) as an .xlsx Blob. The headings stay in English, as the import looks for them. */
export function schoolsFile(schools) {
  const rows = [['Number', 'Name in English', 'Name in Sinhala', 'Funding', 'Members', 'Waiting'],
    ...schools.map((o) => [o.id, o.nameEn, o.nameSi, o.funding === 'government' ? 'Government' : 'Private', o.members, o.pending])];
  const head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', ns = 'http://schemas.openxmlformats.org', type = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
  return zip({
    '[Content_Types].xml': `${head}<Types xmlns="${ns}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${type}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${type}.worksheet+xml"/></Types>`,
    '_rels/.rels': `${head}<Relationships xmlns="${ns}/package/2006/relationships"><Relationship Id="rId1" Type="${ns}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `${head}<workbook xmlns="${ns}/spreadsheetml/2006/main" xmlns:r="${ns}/officeDocument/2006/relationships"><sheets><sheet name="Schools" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `${head}<Relationships xmlns="${ns}/package/2006/relationships"><Relationship Id="rId1" Type="${ns}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
    'xl/worksheets/sheet1.xml': `${head}<worksheet xmlns="${ns}/spreadsheetml/2006/main"><cols><col min="2" max="3" width="45" customWidth="1"/><col min="4" max="4" width="14" customWidth="1"/></cols><sheetData>${rows.map((r, i) =>
      `<row r="${i + 1}">${r.map((v, k) => cell(v, `${'ABCDEF'[k]}${i + 1}`)).join('')}</row>`).join('')}</sheetData></worksheet>`,
  });
}
