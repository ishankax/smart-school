// Strings live in /i18n/<lang>.json; missing keys fall back to English, then to the key itself.
export function makeT(en, cur) {
  return (key, vars) => {
    const s = String(cur?.[key] ?? en?.[key] ?? key);
    return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : s;
  };
}

const LANGS = ['si', 'en', 'ta'];
let en = {};
export let lang = 'si';
export let t = makeT({}, {});

export async function loadLang(want) {
  lang = LANGS.includes(want) ? want : 'si';
  const get = (l) => fetch(`/i18n/${l}.json`).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
  if (!Object.keys(en).length) en = await get('en');
  t = makeT(en, lang === 'en' ? en : await get(lang));
  document.documentElement.lang = lang;
  localStorage.setItem('lang', lang);
}
