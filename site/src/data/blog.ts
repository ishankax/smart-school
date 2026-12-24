// Blog helpers: posts for one language, reading time, related posts.
import { getCollection, type CollectionEntry } from 'astro:content';
import type { Lang } from './site';

export type Post = CollectionEntry<'blog'> & { lang: Lang; slug: string; minutes: number };

export async function posts(lang: Lang): Promise<Post[]> {
  const all = await getCollection('blog');
  return all
    .map((e) => {
      const [l, ...rest] = e.id.split('/');
      const words = (e.body || '').split(/\s+/).filter(Boolean).length;
      return { ...e, lang: l as Lang, slug: rest.join('/'), minutes: Math.max(2, Math.round(words / 180)) } as Post;
    })
    .filter((p) => p.lang === lang)
    .sort((a, b) => b.data.date.getTime() - a.data.date.getTime() || a.data.title.localeCompare(b.data.title));
}

/** Posts sharing the most tags with `p` (and its feature first). */
export function related(all: Post[], p: Post, n = 3): Post[] {
  return all
    .filter((x) => x.slug !== p.slug)
    .map((x) => ({ x, s: x.data.tags.filter((t) => p.data.tags.includes(t)).length + (x.data.feature && x.data.feature === p.data.feature ? 5 : 0) }))
    .sort((a, b) => b.s - a.s)
    .slice(0, n)
    .map((r) => r.x);
}

export const fmtDate = (lang: Lang, d: Date) => new Intl.DateTimeFormat(`${lang}-LK`, { year: 'numeric', month: 'long', day: 'numeric' }).format(d);
