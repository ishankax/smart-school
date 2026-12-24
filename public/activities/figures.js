// Simple drawings for "label" tasks of lab packs (viewBox 0 0 200 200). Each figure has `parts`: the anchor point of
// every part a task may ask about. Part keys must match api/core/src/figures.json (test/labpacks.test.js checks).
// Colours use the app tokens where they exist, so the drawings follow the theme.
const S = 'stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"';
const T = 'stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"';
// A pipe (vessel, airway, gut): an ink outline under a coloured core, so branch joins stay clean.
const tube = (d, c, w = 8) => [`stroke="currentColor" stroke-width="${w + 5}"`, `stroke="${c}" stroke-width="${w}"`]
  .map((s) => `<path d="${d}" ${s} fill="none" stroke-linecap="round" stroke-linejoin="round"/>`).join('');
// World map, simplified equirectangular: "lon,lat lon,lat ..." to SVG points.
const geo = (s) => s.split(' ').map((p) => { const [lo, la] = p.split(',').map(Number); return `${(100 + lo * 0.5556).toFixed(1)},${(100 - la * 0.9).toFixed(1)}`; }).join(' ');
// Sri Lanka: coast points c1.. clockwise from Point Pedro (m = Mannar island) and inner province corners, from
// latitude and longitude (x = 48 + (lon - 79.65) * 46, y = 8 + (9.88 - lat) * 46). Neighbouring provinces share points.
const LK = Object.fromEntries(('c1 75,10 c2 92,27 c3 101,36 c4 107,50 c5 119,63 c6 121,69 c7 128,83 c8 136,98 c9 142,108 c10 148,122 '
  + 'c11 151,140 c12 148,148 c13 144,163 c14 134,170 c15 125,177 c16 116,181 c17 101,186 c18 91,190 c19 74,185 c20 69,180 '
  + 'c21 64,167 c22 62,160 c23 57,144 c24 57,128 c25 54,114 c26 55,99 c27 51,78 c28 59,71 c29 60,58 c30 61,50 m1 49,46 m2 49,44 '
  + 'm3 61,47 c31 69,44 c32 72,28 c33 84,22 c34 74,21 c35 64,20 c36 57,16 c37 62,12 n1 73,67 n2 87,69 j1 103,58 e1 106,76 '
  + 'e2 119,94 j4 119,113 j3 110,115 k1 71,85 j2 82,99 k2 96,97 u1 108,131 u2 103,145 j5 101,152 s1 89,145 s2 82,136 j6 82,127 '
  + 'w1 87,113 w2 66,129 j7 73,131 w3 73,143 w4 76,154 j8 76,166 s3 87,170 s4 101,168 j9 108,166 u3 105,159 u4 119,170 '
  + 'j10 131,159 e3 124,127 e4 133,140 e5 133,150').match(/\S+ \S+/g).map((p) => p.split(' ')));
const lk = (s) => s.split(' ').map((k) => LK[k]).join(' ');
export const FIGURES = {
  plant: {
    parts: { root: [100, 182], stem: [100, 128], leaf: [130, 92], flower: [100, 36], fruit: [68, 76], bud: [134, 56] },
    svg: `<rect x="10" y="158" width="180" height="40" rx="8" fill="#c9a27a"/>
      <path d="M100 160l-20 30M100 160l0 34M100 160l22 28M90 175l-14 6M110 176l14 5" ${S} fill="none"/>
      <path d="M100 160V48M100 110L70 80M100 92l32-30" ${S} fill="none"/>
      <ellipse cx="128" cy="96" rx="22" ry="10" transform="rotate(-25 128 96)" fill="#4caf50" ${S}/>
      <ellipse cx="74" cy="118" rx="22" ry="10" transform="rotate(25 74 118)" fill="#4caf50" ${S}/>
      <g fill="#f06292" ${S}><circle cx="100" cy="24" r="9"/><circle cx="88" cy="36" r="9"/><circle cx="112" cy="36" r="9"/><circle cx="100" cy="46" r="9"/></g>
      <circle cx="100" cy="36" r="6" fill="#ffc93c"/><circle cx="68" cy="76" r="10" fill="#e53935" ${S}/>
      <ellipse cx="134" cy="58" rx="6" ry="9" fill="#81c784" ${S}/>`,
  },
  flower: {
    parts: { petal: [100, 40], centre: [100, 70], stem: [100, 168], leaf: [124, 140], bud: [66, 106] },
    svg: `<path d="M100 84V196M100 150l-30-40" ${S} fill="none"/>
      <g fill="#f48fb1" ${S}>${[0, 60, 120, 180, 240, 300].map((a) => `<ellipse cx="100" cy="44" rx="13" ry="24" transform="rotate(${a} 100 70)"/>`).join('')}</g>
      <circle cx="100" cy="70" r="14" fill="#ffc93c" ${S}/>
      <ellipse cx="124" cy="140" rx="24" ry="10" transform="rotate(-30 124 140)" fill="#4caf50" ${S}/>
      <ellipse cx="66" cy="104" rx="7" ry="12" fill="#81c784" ${S}/>`,
  },
  tree: {
    parts: { roots: [100, 192], trunk: [100, 150], branch: [140, 104], leaves: [100, 34], fruit: [72, 84] },
    svg: `<path d="M90 184l-18 12M100 186v12M110 184l18 12" ${S} fill="none"/>
      <rect x="88" y="100" width="24" height="86" fill="#8d6e63" ${S}/>
      <path d="M110 122l34-22" stroke="#8d6e63" stroke-width="8" stroke-linecap="round"/>
      <g fill="#43a047" ${S}><circle cx="100" cy="58" r="44"/><circle cx="62" cy="80" r="26"/><circle cx="140" cy="78" r="26"/></g>
      <g fill="#e53935"><circle cx="72" cy="84" r="7"/><circle cx="122" cy="52" r="7"/><circle cx="96" cy="90" r="7"/></g>`,
  },
  body: {
    parts: { head: [124, 26], hair: [100, 10], eye: [93, 30], ear: [76, 32], nose: [100, 37], mouth: [100, 46], neck: [100, 61],
      arm: [62, 92], hand: [54, 124], stomach: [100, 102], leg: [114, 168], knee: [86, 154], foot: [80, 192] },
    svg: `<circle cx="100" cy="34" r="24" fill="#f3c9a6" ${S}/><path d="M77 28q23-30 46 0" fill="#4e342e" ${S}/>
      <circle cx="76" cy="34" r="5" fill="#f3c9a6" ${S}/><circle cx="124" cy="34" r="5" fill="#f3c9a6" ${S}/>
      <circle cx="93" cy="31" r="2.5" fill="currentColor"/><circle cx="107" cy="31" r="2.5" fill="currentColor"/>
      <path d="M100 34v5M94 46q6 4 12 0" ${S} fill="none"/>
      <rect x="94" y="57" width="12" height="9" fill="#f3c9a6" ${S}/>
      <rect x="74" y="66" width="52" height="58" rx="10" fill="#4f9ad6" ${S}/>
      <path d="M76 72l-20 48M124 72l20 48" stroke="#f3c9a6" stroke-width="10" stroke-linecap="round"/>
      <circle cx="54" cy="124" r="7" fill="#f3c9a6" ${S}/><circle cx="146" cy="124" r="7" fill="#f3c9a6" ${S}/>
      <path d="M88 124l-2 62M112 124l2 62" stroke="#3949ab" stroke-width="12" stroke-linecap="round"/>
      <ellipse cx="80" cy="192" rx="11" ry="5" fill="#5d4037"/><ellipse cx="120" cy="192" rx="11" ry="5" fill="#5d4037"/>`,
  },
  face: {
    parts: { hair: [100, 38], eyebrow: [72, 80], eye: [72, 94], ear: [30, 108], nose: [100, 116], mouth: [100, 144],
      cheek: [140, 126], chin: [100, 174] },
    svg: `<circle cx="30" cy="108" r="12" fill="#f3c9a6" ${S}/><circle cx="170" cy="108" r="12" fill="#f3c9a6" ${S}/>
      <ellipse cx="100" cy="110" rx="70" ry="74" fill="#f3c9a6" ${S}/>
      <path d="M32 96q0-72 68-72t68 72q-10-40-68-44t-68 44z" fill="#4e342e" ${S}/>
      <path d="M60 80q12-6 24 0M116 80q12-6 24 0" ${S} fill="none"/>
      <g fill="#fff" ${S}><ellipse cx="72" cy="95" rx="11" ry="7"/><ellipse cx="128" cy="95" rx="11" ry="7"/></g>
      <circle cx="72" cy="95" r="4" fill="currentColor"/><circle cx="128" cy="95" r="4" fill="currentColor"/>
      <path d="M100 100l-8 22h16" ${S} fill="none"/><path d="M80 142q20 16 40 0" ${S} fill="none"/>
      <circle cx="140" cy="126" r="10" fill="#f8a5a5" opacity=".7"/><circle cx="60" cy="126" r="10" fill="#f8a5a5" opacity=".7"/>`,
  },
  hand: {
    parts: { thumb: [46, 112], finger: [126, 64], palm: [100, 132], nail: [100, 34], wrist: [100, 182] },
    svg: `<g fill="#f3c9a6" ${S}><rect x="80" y="160" width="40" height="38" rx="6"/>
      <rect x="66" y="92" width="72" height="76" rx="22"/>
      <rect x="68" y="44" width="16" height="60" rx="8"/><rect x="88" y="26" width="16" height="74" rx="8"/>
      <rect x="108" y="32" width="16" height="68" rx="8"/><rect x="126" y="50" width="14" height="54" rx="7"/>
      <rect x="34" y="96" width="16" height="50" rx="8" transform="rotate(-35 42 121)"/></g>
      <rect x="91" y="29" width="10" height="10" rx="3" fill="#fde7e7" ${S}/>`,
  },
  fish: {
    parts: { head: [46, 84], eye: [60, 92], mouth: [36, 104], gill: [78, 102], fin: [110, 62], tail: [180, 100], scales: [118, 108] },
    svg: `<path d="M150 100l38-32v64z" fill="#ff9800" ${S}/><path d="M86 72l30-20 10 24z" fill="#ff9800" ${S}/>
      <ellipse cx="96" cy="100" rx="62" ry="32" fill="#4fc3f7" ${S}/>
      <path d="M78 76q-10 24 0 48" ${S} fill="none"/>
      <g ${S} fill="none">${[[104, 92], [120, 100], [104, 110], [136, 92], [136, 110]].map(([x, y]) => `<path d="M${x} ${y}q6 6 0 12"/>`).join('')}</g>
      <circle cx="60" cy="92" r="6" fill="#fff" ${S}/><circle cx="61" cy="92" r="2.5" fill="currentColor"/>
      <path d="M36 102q6 4 10 0" ${S} fill="none"/>`,
  },
  bird: {
    parts: { beak: [20, 80], eye: [52, 70], head: [60, 56], wing: [112, 92], tail: [178, 102], leg: [96, 150], claw: [112, 168] },
    svg: `<path d="M140 100l46-16v34z" fill="#3f51b5" ${S}/>
      <ellipse cx="100" cy="106" rx="46" ry="30" fill="#5c6bc0" ${S}/>
      <circle cx="56" cy="74" r="20" fill="#5c6bc0" ${S}/>
      <path d="M38 72l-20 8 20 6z" fill="#ffb300" ${S}/>
      <circle cx="52" cy="70" r="4" fill="#fff"/><circle cx="52" cy="70" r="2" fill="currentColor"/>
      <ellipse cx="112" cy="96" rx="30" ry="14" fill="#3949ab" ${S}/>
      <path d="M94 134v30M110 134v30M88 166l6-2 6 4M104 166l6-2 6 4" stroke="#ffb300" stroke-width="3" stroke-linecap="round" fill="none"/>`,
  },
  butterfly: {
    parts: { head: [100, 58], antenna: [84, 26], wing: [52, 84], body: [100, 124], leg: [114, 120] },
    svg: `<path d="M97 52l-13-26M103 52l13-26" ${S} fill="none"/><circle cx="84" cy="25" r="3" fill="currentColor"/><circle cx="116" cy="25" r="3" fill="currentColor"/>
      <g ${S}><ellipse cx="62" cy="86" rx="36" ry="28" fill="#ff7043"/><ellipse cx="138" cy="86" rx="36" ry="28" fill="#ff7043"/>
      <ellipse cx="70" cy="136" rx="26" ry="22" fill="#ffca28"/><ellipse cx="130" cy="136" rx="26" ry="22" fill="#ffca28"/></g>
      <path d="M96 112l-14 8M96 124l-14 8M104 112l14 8M104 124l14 8" ${S} fill="none"/>
      <ellipse cx="100" cy="112" rx="6" ry="42" fill="#5d4037" ${S}/><circle cx="100" cy="60" r="9" fill="#5d4037" ${S}/>`,
  },
  house: {
    parts: { roof: [100, 62], wall: [142, 164], door: [100, 152], window: [66, 122], step: [100, 188] },
    svg: `<rect x="46" y="90" width="108" height="92" fill="#ffe0b2" ${S}/>
      <path d="M32 94L100 34l68 60z" fill="#d84315" ${S}/>
      <rect x="88" y="124" width="24" height="58" fill="#8d6e63" ${S}/><circle cx="106" cy="154" r="2" fill="currentColor"/>
      <g fill="#bbdefb" ${S}><rect x="56" y="110" width="22" height="24"/><rect x="122" y="110" width="22" height="24"/></g>
      <path d="M67 110v24M56 122h22M133 110v24M122 122h22" ${S}/>
      <rect x="80" y="182" width="40" height="10" fill="#bdbdbd" ${S}/>`,
  },
  clock: {
    parts: { hour: [128, 118], minute: [100, 50], twelve: [100, 28], three: [172, 100], six: [100, 174], nine: [28, 100] },
    svg: `<circle cx="100" cy="100" r="86" fill="#fff" ${S}/>
      <g fill="currentColor">${Array.from({ length: 12 }, (_, i) => { const a = (i * Math.PI) / 6; return `<circle cx="${100 + 72 * Math.sin(a)}" cy="${100 - 72 * Math.cos(a)}" r="${i % 3 ? 2.5 : 5}"/>`; }).join('')}</g>
      <path d="M100 100L134 120" stroke="currentColor" stroke-width="7" stroke-linecap="round"/>
      <path d="M100 100V40" stroke="#e53935" stroke-width="4" stroke-linecap="round"/><circle cx="100" cy="100" r="5" fill="currentColor"/>`,
  },
  compass: {
    parts: { north: [100, 20], east: [180, 100], south: [100, 180], west: [20, 100] },
    svg: `<circle cx="100" cy="100" r="70" fill="#fff" ${S}/>
      <path d="M100 30l12 70h-24z" fill="#e53935" ${S}/><path d="M100 170l12-70h-24z" fill="#90a4ae" ${S}/>
      <path d="M30 100l70-10v20zM170 100l-70-10v20z" fill="#cfd8dc" ${S}/><circle cx="100" cy="100" r="6" fill="currentColor"/>`,
  },
  plantcell: {
    parts: { cellwall: [19, 100], membrane: [176, 146], nucleus: [44, 74], cytoplasm: [126, 156], vacuole: [108, 100],
      chloroplast: [164, 70], mitochondrion: [44, 138] },
    svg: `<rect x="14" y="24" width="172" height="152" rx="8" fill="#aed581" ${S}/>
      <rect x="24" y="34" width="152" height="132" rx="4" fill="#f1f8e9" stroke="currentColor" stroke-width="1.5"/>
      <rect x="62" y="58" width="90" height="86" rx="24" fill="#b3e5fc" ${S}/>
      <circle cx="44" cy="74" r="13" fill="#9575cd" ${S}/><circle cx="47" cy="71" r="4" fill="#4527a0"/>
      ${[[164, 70, 90], [164, 122, 90], [104, 46, 0], [86, 154, 0], [40, 108, 90]].map(([x, y, a]) => `<g transform="rotate(${a} ${x} ${y})"><ellipse cx="${x}" cy="${y}" rx="11" ry="6" fill="#43a047" ${S}/><path d="M${x - 6} ${y}h12" stroke="#1b5e20" stroke-width="2"/></g>`).join('')}
      <ellipse cx="44" cy="138" rx="11" ry="6" fill="#ff8a65" ${S}/><path d="M36 138l3-3 3 6 3-6 3 6 3-3" ${T} fill="none"/>`,
  },
  animalcell: {
    parts: { membrane: [172, 80], nucleus: [78, 108], nucleolus: [100, 92], cytoplasm: [60, 80], mitochondrion: [146, 74], ribosome: [142, 137] },
    svg: `<path d="M30 100Q28 40 90 34Q150 26 172 80Q186 130 140 160Q96 184 54 156Q26 136 30 100z" fill="#ffe0b2" ${S}/>
      <circle cx="95" cy="95" r="26" fill="#ce93d8" ${S}/><circle cx="100" cy="92" r="8" fill="#7b1fa2"/>
      ${[[146, 74, 30], [60, 140, -20]].map(([x, y, a]) => `<g transform="rotate(${a} ${x} ${y})"><ellipse cx="${x}" cy="${y}" rx="14" ry="7" fill="#ff8a65" ${S}/><path d="M${x - 9} ${y}l3-4 3 8 3-8 3 8 3-8 3 4" ${T} fill="none"/></g>`).join('')}
      <g fill="currentColor">${[[136, 130], [142, 137], [149, 129], [134, 142], [151, 141], [48, 96], [118, 46], [160, 104], [100, 150]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.2"/>`).join('')}</g>`,
  },
  heart: {
    // Front view: the heart's right side is on the viewer's left. Blue = blood low in oxygen, red = rich in oxygen.
    parts: { rightatrium: [59, 92], leftatrium: [136, 92], rightventricle: [64, 140], leftventricle: [124, 136], aorta: [128, 12],
      venacava: [52, 26], pulmonaryartery: [84, 60], pulmonaryvein: [182, 84], septum: [97, 150] },
    svg: `<path d="M34 84Q34 68 50 68H150Q166 68 166 84V118Q166 150 100 192Q34 150 34 118Z" fill="#d4776f" ${S}/>
      <rect x="44" y="74" width="30" height="36" rx="8" fill="#bbdefb" ${S}/><rect x="116" y="74" width="40" height="36" rx="8" fill="#ffcdd2" ${S}/>
      <path d="M44 118H90V170Q62 150 44 126Z" fill="#bbdefb" ${S}/><path d="M102 120H142Q140 144 106 166Z" fill="#ffcdd2" ${S}/>
      ${tube('M52 76V8', '#1565c0', 12)}${tube('M106 124V34Q106 12 128 12Q150 12 150 34V64', '#e53935', 12)}
      ${tube('M84 124V48Q84 40 92 40H140', '#42a5f5', 10)}${tube('M156 84H192M156 102H192', '#ef5350', 7)}`,
  },
  eye: {
    // Side section, light comes in from the left.
    parts: { cornea: [33, 100], iris: [50, 76], pupil: [49, 100], lens: [62, 100], ciliarybody: [63, 64], retina: [155, 55],
      sclera: [145, 161], opticnerve: [188, 100] },
    svg: `<rect x="172" y="91" width="26" height="18" fill="#ffe082" ${S}/>
      <circle cx="110" cy="100" r="70" fill="#fafafa" ${S}/>
      <path d="M73.3 47.6A64 64 0 1 1 73.3 152.4" stroke="#e57373" stroke-width="6" fill="none"/>
      <path d="M49 65Q14 100 49 135" fill="#e3f2fd" ${S}/>
      <path d="M54 64L70 58 66 74ZM54 136L70 142 66 126Z" fill="#8d6e63" ${S}/><path d="M66 74L62 80M66 126L62 120" ${T}/>
      <ellipse cx="62" cy="100" rx="10" ry="22" fill="#bbdefb" ${S}/>
      <path d="M50 66V88M50 112V134" stroke="#6d4c41" stroke-width="6"/>`,
  },
  ear: {
    parts: { pinna: [20, 90], earcanal: [68, 100], eardrum: [98, 100], ossicles: [117, 86], cochlea: [150, 126], semicircular: [146, 54],
      eustachian: [118, 158], auditorynerve: [181, 108] },
    svg: `<rect x="44" y="30" width="156" height="170" fill="#efe0cf"/>
      <path d="M42 40Q14 30 10 70Q8 110 24 138Q34 156 46 146Q38 126 42 110V90Q30 70 42 40Z" fill="#f3c9a6" ${S}/>
      <path d="M32 56Q20 84 30 120" ${S} fill="none"/>
      ${tube('M42 100H95', '#fde7d7', 14)}<rect x="101" y="76" width="34" height="48" rx="6" fill="#fff" ${S}/>
      ${tube('M112 120Q116 160 130 196', '#ffccbc', 8)}
      <ellipse cx="98" cy="100" rx="3" ry="15" fill="#f48fb1" ${S}/>
      <path d="M100 96L112 85 121 88 125 99 135 101" stroke="#8d6e63" stroke-width="4" fill="none" stroke-linejoin="round"/>
      <g fill="#8d6e63"><circle cx="112" cy="85" r="4"/><circle cx="121" cy="88" r="4"/></g>
      <g stroke="#26a69a" stroke-width="4" fill="none"><ellipse cx="146" cy="72" rx="10" ry="18"/><ellipse cx="162" cy="84" rx="16" ry="8"/></g>
      ${tube('M142 106L146 114', '#b2dfdb', 6)}<circle cx="142" cy="100" r="8" fill="#b2dfdb" ${S}/>
      ${tube('M160 116Q176 106 198 106', '#ffd54f', 6)}
      <circle cx="149" cy="126" r="14" fill="#e1bee7" ${S}/>
      <path d="M149 126m-3 0a3 3 0 1 1 6 0a6 6 0 1 1-12 0a9 9 0 1 1 18 0a12 12 0 1 1-24 0" stroke="#8e24aa" stroke-width="2.5" fill="none"/>`,
  },
  digestive: {
    // Front view: the body's right side (liver) is on the viewer's left.
    parts: { mouth: [100, 33], oesophagus: [100, 52], liver: [64, 80], stomach: [140, 94], gallbladder: [82, 103], pancreas: [120, 124],
      smallintestine: [100, 161], largeintestine: [66, 160], rectum: [104, 192] },
    svg: `<rect x="92" y="40" width="16" height="14" fill="#f3c9a6" ${S}/>
      <path d="M58 50Q40 52 40 80V198H160V80Q160 52 142 50Z" fill="#fdf0e6" ${S}/>
      <ellipse cx="100" cy="24" rx="18" ry="20" fill="#f3c9a6" ${S}/><ellipse cx="100" cy="33" rx="7" ry="3.5" fill="#e57373" ${S}/>
      ${tube('M100 38V74Q100 82 110 82', '#ef9a9a', 6)}
      ${tube('M106 112Q90 120 92 134Q94 148 80 150H122Q128 150 128 156Q128 161 122 161H82Q76 161 76 166Q76 172 82 172H124', '#f8bbd0', 6)}
      <path d="M106 78Q146 62 150 92Q150 118 120 116L106 114Q128 106 126 94Q120 84 106 86Z" fill="#f48fb1" ${S}/>
      <ellipse cx="116" cy="124" rx="22" ry="5" fill="#ffcc80" ${S}/>
      <ellipse cx="82" cy="100" rx="6" ry="8" fill="#81c784" ${S}/>
      <path d="M44 72Q80 54 124 66Q118 76 100 80Q90 90 80 94Q60 102 44 92Z" fill="#a1453a" ${S}/>
      ${tube('M66 186V144Q66 138 74 138H128Q136 138 136 146V172Q136 184 120 184H106', '#bcaaa4', 10)}${tube('M104 182V196', '#8d6e63', 9)}`,
  },
  lungs: {
    parts: { larynx: [100, 18], trachea: [100, 54], bronchus: [113, 88], bronchiole: [152, 124], alveoli: [50, 136], lung: [62, 82],
      ribs: [22, 94], diaphragm: [56, 160] },
    svg: `<g fill="#eeeeee" ${T}>${[[30, 72], [22, 94], [19, 116], [20, 138], [25, 160]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="5" ry="8"/><ellipse cx="${200 - x}" cy="${y}" rx="5" ry="8"/>`).join('')}</g>
      <path d="M90 64Q60 48 42 82Q30 114 32 152Q58 140 90 156Q96 110 90 64ZM110 64Q140 48 158 82Q170 114 168 152Q142 140 110 156Q104 110 110 64Z" fill="#f8bbd0" ${S}/>
      <path d="M14 178Q56 148 100 166Q144 148 186 178" stroke="#e57373" stroke-width="6" fill="none" stroke-linecap="round"/>
      <path d="M126 98L146 90 158 80M146 90L162 96M126 98L148 116 162 112M148 116L156 132M74 98L56 90M74 98L58 112 51 130" stroke="#ad1457" stroke-width="2.2" fill="none" stroke-linecap="round"/>
      <g fill="#f06292" stroke="currentColor" stroke-width="1">${[[46, 134], [52, 131], [55, 137], [49, 140], [44, 139]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.5"/>`).join('')}</g>
      ${tube('M100 78L74 98M100 78L126 98', '#ffe0b2', 7)}<rect x="94" y="26" width="12" height="54" fill="#ffe0b2" ${S}/>
      <path d="M94 36h12M94 46h12M94 56h12M94 66h12" ${T}/><rect x="90" y="8" width="20" height="20" rx="5" fill="#ffcc80" ${S}/>`,
  },
  flowersection: {
    // Long section of a flower with both stamens and a carpel.
    parts: { petal: [48, 106], sepal: [65, 152], anther: [130, 86], filament: [120, 121], stigma: [100, 64], style: [100, 96],
      ovary: [112, 138], ovule: [105, 146], receptacle: [100, 163] },
    svg: `<rect x="96" y="164" width="8" height="36" fill="#66bb6a" ${S}/>
      <path d="M92 156Q40 140 30 70Q60 90 94 150ZM108 156Q160 140 170 70Q140 90 106 150Z" fill="#f48fb1" ${S}/>
      <path d="M88 162Q56 162 46 140Q70 146 92 158ZM112 162Q144 162 154 140Q130 146 108 158Z" fill="#66bb6a" ${S}/>
      <path d="M90 154L70 90M110 154L130 90" stroke="#9ccc65" stroke-width="3" stroke-linecap="round"/>
      <g fill="#ffca28" ${S}><ellipse cx="69" cy="86" rx="5" ry="9" transform="rotate(-18 69 86)"/><ellipse cx="131" cy="86" rx="5" ry="9" transform="rotate(18 131 86)"/></g>
      <rect x="97" y="68" width="6" height="58" fill="#c5e1a5" ${S}/><ellipse cx="100" cy="64" rx="9" ry="5" fill="#ff8a65" ${S}/>
      <ellipse cx="100" cy="140" rx="16" ry="18" fill="#aed581" ${S}/>
      <g fill="#fff59d" stroke="currentColor" stroke-width="1.2">${[[95, 132], [105, 132], [95, 146], [105, 146]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4"/>`).join('')}</g>
      <ellipse cx="100" cy="162" rx="18" ry="6" fill="#9ccc65" ${S}/>`,
  },
  atom: {
    // Bohr model of carbon: 6 protons (red) and 6 neutrons (grey); 2 electrons on the first shell, 4 on the second.
    parts: { nucleus: [86, 120], proton: [118, 106], neutron: [89, 85], electron: [158, 42], shell: [65, 135] },
    svg: `<g fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="100" cy="100" r="50"/><circle cx="100" cy="100" r="82"/></g>
      <circle cx="100" cy="100" r="28" fill="#fff3e0" ${S}/>
      <g stroke="currentColor" stroke-width="1">${[[0, 0, 1], ...[0, 60, 120, 180, 240, 300].map((a, i) => [10, a, i % 2]),
    ...[18, 90, 162, 234, 306].map((a, i) => [19, a, [1, 0, 1, 0, 0][i]])].map(([d, a, p]) => `<circle cx="${(100 + d * Math.cos(a * Math.PI / 180)).toFixed(1)}" cy="${(100 + d * Math.sin(a * Math.PI / 180)).toFixed(1)}" r="5.5" fill="${p ? '#e53935' : '#90a4ae'}"/>`).join('')}</g>
      <g fill="#1e88e5" stroke="currentColor" stroke-width="1.5">${[[50, 100], [150, 100], [42, 42], [158, 42], [42, 158], [158, 158]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6"/>`).join('')}</g>`,
  },
  circuit: {
    // Circuit diagram: cell, switch, lamp, resistor and ammeter in one loop; the voltmeter across the resistor only.
    parts: { cell: [100, 40], bulb: [170, 90], switch: [38, 87], resistor: [75, 140], ammeter: [130, 140], voltmeter: [75, 176], wire: [30, 124] },
    svg: `<path d="M95 40H30V72M30 100V140H60M90 140H119M141 140H170V102M170 78V40H105M50 140V176H64M86 176H100V140" ${S} fill="none"/>
      <path d="M95 26V54" ${S}/><path d="M105 33V47" stroke="currentColor" stroke-width="5"/>
      <text x="86" y="30" font-size="14" font-weight="700" text-anchor="middle" fill="currentColor">+</text>
      <circle cx="30" cy="72" r="3" fill="currentColor"/><circle cx="30" cy="100" r="3" fill="currentColor"/><path d="M30 100L46 74" ${S}/>
      <circle cx="170" cy="90" r="12" fill="#fff" ${S}/><path d="M161.5 81.5l17 17M178.5 81.5l-17 17" ${S}/>
      <rect x="60" y="133" width="30" height="14" fill="#fff" ${S}/>
      <g fill="currentColor"><circle cx="50" cy="140" r="3.5"/><circle cx="100" cy="140" r="3.5"/></g>
      ${[[130, 140, 'A'], [75, 176, 'V']].map(([x, y, s]) => `<circle cx="${x}" cy="${y}" r="11" fill="#fff" ${S}/><text x="${x}" y="${y + 5}" font-size="14" font-weight="700" text-anchor="middle" fill="currentColor">${s}</text>`).join('')}`,
  },
  microscope: {
    // School compound light microscope with a mirror, side view.
    parts: { eyepiece: [115, 18], tube: [115, 70], nosepiece: [115, 117], objective: [115, 129], stage: [164, 144], clips: [150, 136],
      mirror: [115, 160], coarsefocus: [80, 74], finefocus: [57, 128], arm: [64, 96], base: [100, 182] },
    svg: `<path d="M36 190H164L154 174H46Z" fill="#455a64" ${S}/>
      ${tube('M62 174V150Q52 120 64 96Q74 70 98 58', '#607d8b', 12)}<rect x="92" y="50" width="14" height="18" fill="#607d8b" ${S}/>
      <path d="M62 160H104" stroke="currentColor" stroke-width="3"/>
      <ellipse cx="115" cy="160" rx="13" ry="5" transform="rotate(-15 115 160)" fill="#b3e5fc" ${S}/>
      <rect x="104" y="30" width="22" height="82" fill="#90a4ae" ${S}/><rect x="108" y="10" width="14" height="20" fill="#b0bec5" ${S}/>
      <rect x="106" y="7" width="18" height="5" rx="2" fill="#78909c" ${S}/>
      <path d="M100 112H130L125 122H105Z" fill="#78909c" ${S}/>
      <path d="M110 122h10v14h-10zM106 120l-8 12 5 3 8-12zM124 120l8 12-5 3-8-12z" fill="#cfd8dc" ${S}/>
      <rect x="96" y="136" width="40" height="4" fill="#e1f5fe" ${T}/><rect x="62" y="140" width="110" height="8" fill="#455a64" ${S}/>
      <path d="M138 139L162 134M96 139L72 134" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>
      <circle cx="80" cy="74" r="10" fill="#b0bec5" ${S}/><circle cx="80" cy="74" r="3" fill="currentColor"/>
      <circle cx="57" cy="128" r="6" fill="#cfd8dc" ${S}/>`,
  },
  apparatus: {
    // Burette, measuring cylinder, test tube, funnel (top); beaker, conical flask, Bunsen burner, tripod (bottom).
    parts: { burette: [25, 46], measuringcylinder: [75, 40], testtube: [122, 40], funnel: [170, 32], beaker: [26, 170],
      conicalflask: [75, 150], bunsen: [122, 150], tripod: [170, 160] },
    svg: `<g fill="#e3f2fd" ${S}><rect x="20" y="6" width="10" height="74"/><rect x="64" y="12" width="22" height="74"/>
      <path d="M114 14V76A8 8 0 0 0 130 76V14"/><path d="M148 20H192L174 54V92H166V54Z"/>
      <path d="M6 116Q10 116 10 120V190H42V116"/><path d="M70 110H80V136L98 188H52L70 136Z"/></g>
      <g fill="#90caf9"><rect x="22" y="30" width="6" height="48"/><rect x="66" y="50" width="18" height="34"/><rect x="12" y="150" width="28" height="38"/></g>
      <path d="M116 60V76A6 6 0 0 0 128 76V60Z" fill="#ef9a9a"/><path d="M59.6 166H90.4L96 184H54Z" fill="#a5d6a7"/>
      <path d="M${Array.from({ length: 8 }, (_, i) => `20 ${14 + i * 8}h5M64 ${20 + i * 8}h7`).join('M')}M${[0, 1, 2, 3].map((i) => `34 ${130 + i * 12}h8`).join('M')}M111 14h22M60 12l-4-5" ${T} fill="none"/>
      <rect x="14" y="80" width="22" height="5" fill="#78909c" ${S}/><path d="M23 85L25 96 27 85" ${S} fill="none"/>
      <rect x="56" y="86" width="38" height="7" rx="2" fill="#b0bec5" ${S}/>
      <path d="M122 124Q110 112 122 98Q134 112 122 124Z" fill="#42a5f5" ${S}/>
      <rect x="117" y="126" width="10" height="58" fill="#90a4ae" ${S}/><rect x="115" y="162" width="14" height="8" fill="#546e7a"/>
      ${tube('M127 178H140', '#90a4ae', 4)}<rect x="106" y="184" width="32" height="8" rx="3" fill="#607d8b" ${S}/>
      ${tube('M152 131L146 190M170 131V190M188 131L194 190', '#757575', 4)}<rect x="148" y="126" width="44" height="5" fill="#616161" ${S}/>`,
  },
  provinces: {
    // The nine provinces of Sri Lanka (simplified), north at the top.
    parts: { northern: [82, 48], northcentral: [93, 82], northwestern: [64, 100], eastern: [128, 100], central: [95, 122],
      western: [64, 148], sabaragamuwa: [88, 156], uva: [118, 142], southern: [100, 177] },
    svg: `<rect width="200" height="200" fill="#e3f2fd"/>${[
      ['c28 c29 c30 m1 m2 m3 c31 c32 c33 c34 c35 c36 c37 c1 c2 c3 c4 j1 n2 n1', '#ffe082'], ['n1 n2 j1 e1 e2 j4 j3 k2 j2 k1', '#a5d6a7'],
      ['c24 c25 c26 c27 c28 n1 k1 j2 w1 j6 j7 w2', '#90caf9'], ['c4 c5 c6 c7 c8 c9 c10 c11 c12 c13 j10 e5 e4 e3 j4 e2 e1 j1', '#f48fb1'],
      ['j2 k2 j3 u1 u2 j5 s1 s2 j6 w1', '#ce93d8'], ['c21 c22 c23 c24 w2 j7 w3 w4 j8', '#ffab91'],
      ['j6 s2 s1 j5 u3 j9 s4 s3 j8 w4 w3 j7', '#80cbc4'], ['j3 j4 e3 e4 e5 j10 u4 j9 u3 j5 u2 u1', '#e6ee9c'],
      ['c13 c14 c15 c16 c17 c18 c19 c20 c21 j8 s3 s4 j9 u4 j10', '#bcaaa4']].map(([p, c]) => `<polygon points="${lk(p)}" fill="${c}" ${T}/>`).join('')}`,
  },
  continents: {
    // Simplified equirectangular world map: the Americas on the left, the Pacific at both edges.
    parts: { africa: [111, 96], asia: [153, 55], europe: [108, 55], northamerica: [44, 60], southamerica: [67, 111], australia: [174, 122],
      antarctica: [83, 174], pacific: [22, 96], atlantic: [81, 78], indian: [142, 118], arctic: [106, 24], southernocean: [133, 150] },
    svg: `<rect width="200" height="200" fill="#bbdefb"/>${[
      ['-168,66 -150,71 -128,70 -115,73 -95,72 -90,68 -94,60 -90,57 -82,53 -78,58 -78,62 -72,62 -65,60 -60,55 -56,52 -66,45 -70,42 -76,35 -81,31 -80,26 -82,26 -84,30 -90,30 -97,28 -97,21 -94,18 -90,21 -87,21 -88,16 -84,15 -83,10 -78,8 -80,7 -86,11 -92,15 -105,20 -110,24 -112,30 -117,32 -124,40 -125,48 -132,55 -140,60 -150,61 -158,58 -165,55 -160,60 -165,62', '#ffcc80'],
      ['-55,60 -42,60 -22,70 -18,77 -30,83 -60,82 -70,78 -58,72', '#ffcc80'],
      ['-78,8 -72,12 -62,10 -52,5 -50,0 -40,-3 -35,-6 -38,-13 -40,-22 -48,-26 -53,-34 -58,-38 -63,-40 -65,-46 -68,-52 -70,-55 -74,-52 -75,-44 -73,-37 -71,-30 -70,-18 -76,-14 -81,-6 -80,-1 -78,2', '#a5d6a7'],
      ['-10,36 -9,43 -2,44 -5,48 2,51 8,54 8,57 12,55 20,55 28,60 22,65 18,60 13,56 6,58 5,62 15,69 28,71 40,68 60,68 60,50 50,45 40,42 29,41 26,40 23,37 21,40 19,42 14,45 18,40 16,38 12,42 9,44 3,43 -2,37', '#ce93d8'],
      ['-5,50 1,51 -2,56 -3,59 -6,58 -5,54 -3,53', '#ce93d8'],
      ['60,68 70,73 80,73 100,77 115,73 140,72 160,70 180,68 180,66 172,61 163,56 157,51 156,58 143,59 137,54 141,48 135,43 130,42 129,35 126,35 125,39 121,40 122,37 120,31 121,28 117,24 110,21 108,16 109,11 105,9 101,13 100,8 104,1.5 100,4 98,8 98,16 94,17 92,22 88,22 80,15 77,8 73,17 72,21 67,25 57,25 59,22 55,17 45,13 43,13 39,20 35,28 34,32 36,36 29,41 40,42 50,45 60,50', '#fff59d'],
      ['130,31 135,34 140,36 142,40 141,45 140,42 136,36 131,34', '#fff59d'], ['95,5 106,-6 104,-6 96,2', '#fff59d'], ['109,1 117,7 119,1 116,-4 110,-3', '#fff59d'],
      ['-17,21 -16,14 -14,10 -8,4.5 0,5.5 6,4.5 9,4 10,0 13,-6 12,-17 15,-27 18,-34 25,-34 31,-30 35,-23 35,-18 40,-15 40,-10 39,-5 43,0 48,5 51,12 43,11 38,18 33,28 32,31 25,32 20,31 11,37 8,37 -2,35 -6,36 -10,30 -13,27', '#ffab91'],
      ['44,-25 47,-25 50,-15 49,-12 44,-17', '#ffab91'],
      ['114,-22 114,-34 118,-35 123,-34 130,-32 135,-35 138,-35 140,-38 146,-39 150,-37 153,-28 153,-25 146,-19 145,-15 143,-11 141,-13 136,-12 136,-15 131,-12 129,-15 126,-14 122,-17', '#f48fb1'],
      ['131,-1 141,-3 150,-10 142,-9 132,-4', '#f48fb1'], ['172,-35 178,-38 174,-41 167,-46 171,-44', '#f48fb1'],
      ['-180,-78 -150,-77 -120,-74 -100,-73 -75,-73 -65,-66 -58,-63 -62,-68 -60,-75 -30,-78 0,-70 30,-69 70,-67 100,-66 140,-66 170,-71 180,-78 180,-90 -180,-90', '#fafafa'],
    ].map(([p, c]) => `<polygon points="${geo(p)}" fill="${c}" ${T}/>`).join('')}`,
  },
  computer: {
    parts: { monitor: [124, 62], systemunit: [176, 100], keyboard: [60, 136], mouse: [160, 150], printer: [70, 186], speaker: [26, 90], webcam: [100, 18] },
    svg: `<rect x="12" y="50" width="28" height="58" rx="4" fill="#616161" ${S}/><g fill="#9e9e9e" ${T}><circle cx="26" cy="66" r="6"/><circle cx="26" cy="90" r="10"/></g>
      <path d="M92 98H108L112 110H88Z" fill="#616161" ${S}/><rect x="74" y="110" width="52" height="5" rx="2" fill="#616161" ${S}/>
      <rect x="48" y="24" width="104" height="74" rx="5" fill="#424242" ${S}/><rect x="54" y="30" width="92" height="60" fill="#90caf9"/>
      <rect x="90" y="12" width="20" height="12" rx="5" fill="#616161" ${S}/><circle cx="100" cy="18" r="3" fill="#90caf9"/>
      <rect x="160" y="34" width="32" height="96" rx="3" fill="#757575" ${S}/><rect x="166" y="46" width="20" height="4" fill="#424242"/>
      <circle cx="176" cy="64" r="4" fill="#a5d6a7"/><path d="M166 112h20M166 118h20" stroke="#424242" stroke-width="2"/>
      <rect x="36" y="122" width="104" height="28" rx="4" fill="#9e9e9e" ${S}/>
      <g fill="#eeeeee">${Array.from({ length: 30 }, (_, i) => `<rect x="${41 + (i % 10) * 9.6}" y="${126 + Math.floor(i / 10) * 7.5}" width="7.6" height="5.5" rx="1"/>`).join('')}</g>
      <path d="M160 133Q164 126 172 130" ${T} fill="none"/><ellipse cx="160" cy="146" rx="9" ry="13" fill="#bdbdbd" ${S}/><path d="M160 133V143" ${T}/>
      <rect x="36" y="156" width="52" height="14" fill="#fff" ${S}/><rect x="24" y="170" width="76" height="22" rx="4" fill="#e0e0e0" ${S}/>
      <rect x="36" y="180" width="52" height="4" fill="#616161"/>`,
  },
  geometry: {
    // A circle (centre, radius, diameter, chord, red arc) and a right-angled triangle.
    parts: { centre: [62, 76], radius: [75, 54], diameter: [100, 76], chord: [62, 114], arc: [24, 44], hypotenuse: [155, 140],
      rightangle: [126, 174], vertex: [120, 100] },
    svg: `<circle cx="62" cy="76" r="50" fill="#e3f2fd" ${S}/>
      <path d="M12.8 67.3A50 50 0 0 1 44.9 29" stroke="#e53935" stroke-width="6" fill="none" stroke-linecap="round"/>
      <path d="M12 76H112" stroke="#1e88e5" stroke-width="3"/><path d="M62 76L87 32.7" stroke="#43a047" stroke-width="3"/>
      <path d="M29.5 114H94.5" stroke="#fb8c00" stroke-width="3"/><circle cx="62" cy="76" r="4" fill="currentColor"/>
      <path d="M120 100V180H190Z" fill="#fff8e1" ${S}/><path d="M120 100L190 180" stroke="#8e24aa" stroke-width="4" stroke-linecap="round"/>
      <path d="M120 168H132V180" stroke="currentColor" stroke-width="2" fill="none"/><circle cx="120" cy="100" r="4" fill="currentColor"/>`,
  },
};
