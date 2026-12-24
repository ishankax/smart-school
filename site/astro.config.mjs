// Public website for eschool.edu.lk (si/en/ta). Built on claude-ct by scripts/site-build.sh; the output is copied
// into the Worker's assets (public/) next to the app, which lives at /app/. Catalogue pages (/<lang>/learn/...)
// are rendered by the Worker in Rust inside the shell made by src/pages/_shell/[lang].astro.
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import icon from 'astro-icon';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  site: 'https://eschool.edu.lk',
  trailingSlash: 'ignore',
  build: { format: 'directory', inlineStylesheets: 'auto' },
  compressHTML: true,
  prefetch: { prefetchAll: false, defaultStrategy: 'hover' },
  image: { responsiveStyles: true },
  integrations: [
    icon({ include: { ph: ['*'] } }),
    sitemap({
      filter: (p) => !p.includes('/shell/') && !p.endsWith('/404/'),
      i18n: { defaultLocale: 'si', locales: { si: 'si-LK', en: 'en-LK', ta: 'ta-LK' } },
    }),
  ],
  vite: { plugins: [tailwindcss()] },
});
