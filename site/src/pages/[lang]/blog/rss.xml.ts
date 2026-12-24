import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { LANGS, ORIGIN, type Lang } from '../../../data/site';
import { dict } from '../../../i18n';
import { posts } from '../../../data/blog';

export const getStaticPaths = () => LANGS.map((lang) => ({ params: { lang } }));

export async function GET({ params }: APIContext) {
  const lang = params.lang as Lang;
  const t = dict(lang);
  return rss({
    title: t.blog.title,
    description: t.blog.description,
    site: ORIGIN,
    customData: `<language>${lang}-lk</language>`,
    items: (await posts(lang)).map((p) => ({ title: p.data.title, description: p.data.description, pubDate: p.data.date, link: `/${lang}/blog/${p.slug}/` })),
  });
}
