// Food tests: pick a food and a reagent; one tube shows the start colour, the other the result (Benedict's needs
// the hot water bath first). The results table (food x nutrient) is filled with + or - once a test has been done.
import { FOODS, TESTS, NUTRIENTS, COLOURS, foodResult, tableAnswer } from './logic.js';

const tube = (x, colour, kind) => {
  const glass = `M${x} 12v82a14 14 0 0 0 28 0v-82`, liquid = `M${x} 48v46a14 14 0 0 0 28 0v-46z`;
  const fill = !colour ? '' : kind === 'layer'
    ? `<path d="${liquid}" fill="#f8fafc"/><rect x="${x}" y="48" width="28" height="9" fill="${colour}"/>`
    : `<path d="${liquid}" fill="${colour}" opacity=".9"/>${kind === 'ppt' ? `<path d="M${x + 2} 98a12 12 0 0 0 24 0z" fill="#7c2d12"/>` : ''}`
      + (kind === 'drops' ? `<circle cx="${x + 9}" cy="100" r="2.5" fill="#dc2626"/><circle cx="${x + 18}" cy="102" r="2" fill="#dc2626"/>` : '');
  return `${fill}<path d="${glass}" fill="none" stroke="#64748b" stroke-width="2.5"/>`;
};
const kindOf = (c) => (c === 'redlayer' ? 'layer' : c === 'nolayer' ? 'drops' : c === 'brickred' || c === 'orange' ? 'ppt' : '');

export function foodtests(box, { t, st, onChange }) {
  const L = (k) => t(`lab.biolab.${k}`);
  const foods = Object.keys(FOODS), tests = Object.keys(TESTS);
  box.innerHTML = `<p class="small soft">${L('food.pickFood')}</p><div class="lab-row bio-foods">${foods.map((f) =>
      `<button type="button" class="btn small ghost" data-food="${f}">${L(`food.${f}`)}</button>`).join('')}</div>
    <p class="small soft">${L('food.pickTest')}</p><div class="lab-row bio-tests">${tests.map((x) =>
      `<button type="button" class="btn small ghost" data-test="${x}">${L(`test.${x}`)}</button>`).join('')}</div>
    <div class="lab-row"><button type="button" class="btn small bio-heat" hidden>${L('food.heat')}</button></div>
    <div class="lab-svg narrow"><svg class="bio-tubes" viewBox="0 0 200 148" role="img" aria-label="${L('food.tube')}"></svg></div>
    <p class="lab-say bio-res" aria-live="polite"></p>
    <h3>${L('food.table')}</h3><p class="small soft">${L('food.tableHow')}</p>
    <div class="bio-scroll"><table class="bio-table"><thead><tr><th scope="col">${L('food.food')}</th>${NUTRIENTS.map((n) => `<th scope="col">${L(`nutrient.${n}`)}</th>`).join('')}<th></th></tr></thead>
    <tbody>${foods.map((f) => `<tr data-row="${f}"><th scope="row">${L(`food.${f}`)}</th>${NUTRIENTS.map((n) =>
      `<td><button type="button" class="btn small ghost" data-cell="${f}.${n}" aria-label="${L(`food.${f}`)}, ${L(`nutrient.${n}`)}"></button></td>`).join('')}<td class="bio-mark"></td></tr>`).join('')}</tbody></table></div>
    <p class="small bio-tmsg" aria-live="polite"></p>`;
  const q = (s) => box.querySelector(s);
  const draw = () => {
    const { food, test, heated } = st, x = test && TESTS[test];
    box.querySelectorAll('[data-food]').forEach((b) => { const on = b.dataset.food === food; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    box.querySelectorAll('[data-test]').forEach((b) => { const on = b.dataset.test === test; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    q('.bio-heat').hidden = !(x?.heat && food && !heated);
    const res = food && test ? foodResult(food, test, heated) : null;
    q('.bio-tubes').innerHTML = (x?.heat && heated ? '<rect x="112" y="40" width="64" height="76" rx="6" fill="#bae6fd" opacity=".6" stroke="#0284c7"/><path d="M122 126q4-5 0-9M144 126q4-5 0-9M166 126q4-5 0-9" stroke="#f97316" stroke-width="2" fill="none"/>' : '')
      + tube(36, x ? COLOURS[x.start] : '', '') + tube(130, res ? COLOURS[res] : '', res ? kindOf(res) : '')
      + `<text x="50" y="144" text-anchor="middle" font-size="11" fill="currentColor">${L('food.start')}</text><text x="144" y="144" text-anchor="middle" font-size="11" fill="currentColor">${L('food.result')}</text>`;
    q('.bio-res').textContent = !res ? '' : `${L(`food.${food}`)} + ${L(`test.${test}`)}: ${L(`colour.${res}`)}${x.heat && !heated ? `. ${L('food.notHeated')}` : x.heat ? `. ${L('food.heated')}` : ''}`;
    box.querySelectorAll('[data-cell]').forEach((b) => { const v = st.table[b.dataset.cell] || ''; b.textContent = v || '?'; b.classList.toggle('on', !!v); });
    box.querySelectorAll('[data-row]').forEach((r) => {
      const f = r.dataset.row, all = NUTRIENTS.every((n) => st.table[`${f}.${n}`]);
      r.querySelector('.bio-mark').textContent = !all ? '' : NUTRIENTS.every((n) => st.table[`${f}.${n}`] === tableAnswer(f, n)) ? '✓' : '✗';
    });
    onChange(st);
  };
  const pick = () => {
    if (st.food && st.test && (!TESTS[st.test].heat || st.heated)) st.tested.add(`${st.food}.${TESTS[st.test].finds}`);
    draw();
  };
  box.querySelectorAll('[data-food]').forEach((b) => (b.onclick = () => { st.food = b.dataset.food; st.heated = false; pick(); }));
  box.querySelectorAll('[data-test]').forEach((b) => (b.onclick = () => { st.test = b.dataset.test; st.heated = false; pick(); }));
  q('.bio-heat').onclick = () => { st.heated = true; pick(); };
  box.querySelectorAll('[data-cell]').forEach((b) => (b.onclick = () => {
    const c = b.dataset.cell;
    if (!st.tested.has(c)) { q('.bio-tmsg').textContent = L('food.first'); return; }
    q('.bio-tmsg').textContent = '';
    st.table[c] = { '': '+', '+': '-', '-': '' }[st.table[c] || ''];
    draw();
  }));
  draw();
}
