import en from './en';
import si from './si';
import ta from './ta';
import { LANGS, type Lang } from '../data/site';

export const DICTS = { si, en, ta } as const;
export const dict = (l: Lang) => DICTS[l];
export const fill = (s: string, vars: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
/** Path for the same page in another language: `/si/features/library/` -> `/ta/features/library/`. */
export const swapLang = (path: string, to: Lang) => path.replace(/^\/(si|en|ta)(?=\/|$)/, `/${to}`);
export const langPaths = () => LANGS.map((lang) => ({ params: { lang } }));
/** Name of each language in its own script, for the switcher. */
export const LANG_NAMES: Record<Lang, string> = { si: 'සිංහල', en: 'English', ta: 'தமிழ்' };
export const NUM = (l: Lang, n: number) => new Intl.NumberFormat(l === 'en' ? 'en-LK' : `${l}-LK`).format(n);
