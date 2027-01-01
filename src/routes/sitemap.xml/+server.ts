import type { RequestHandler } from '@sveltejs/kit';
import { READING_PATH } from '#lib/constants/reading.ts';
import { WRITING_PATH } from '#lib/constants/writing.ts';
import { writing } from '#lib/server/writing/index.ts';
import { fetchArticles } from '#lib/services/articles-api.ts';
import { resolveSitemapUrl } from '#lib/shared/site-url.ts';
import { writingPiecePath } from '#lib/shared/writing.ts';
import { escapeXml } from '#lib/shared/xml.ts';

interface SitemapEntry {
  path: string;
  changefreq: 'daily' | 'weekly' | 'monthly';
  priority: number;
  /** When the page last changed (YYYY-MM-DD), if known. */
  lastmod?: string;
}

function renderEntry({ path, changefreq, priority, lastmod }: SitemapEntry): string {
  return `
  <url>
    <loc>${escapeXml(resolveSitemapUrl(path))}</loc>${lastmod ? `\n    <lastmod>${lastmod}</lastmod>` : ''}
    <changefreq>${changefreq}</changefreq>
    <priority>${priority}</priority>
  </url>`;
}

export const GET: RequestHandler = async function GET({ setHeaders }) {
  const { totalPages } = await fetchArticles({});

  const entries: SitemapEntry[] = [
    { path: '/', changefreq: 'daily', priority: 1 },
    { path: '/about', changefreq: 'monthly', priority: 0.4 },
    { path: WRITING_PATH, changefreq: 'weekly', priority: 1 },
    ...writing.pieces.map(
      ({ slug, date, updated }): SitemapEntry => ({
        path: writingPiecePath(slug),
        changefreq: 'monthly',
        priority: 0.8,
        lastmod: updated ?? date,
      }),
    ),
    { path: '/articles', changefreq: 'weekly', priority: 1 },
    ...Array.from({ length: totalPages }, (_, i): SitemapEntry => ({ path: `/articles/${i + 1}`, changefreq: 'weekly', priority: 0.8 })),
    { path: READING_PATH, changefreq: 'weekly', priority: 0.8 },
    { path: '/portfolio', changefreq: 'monthly', priority: 0.4 },
    { path: '/privacy', changefreq: 'monthly', priority: 0.1 },
    { path: '/uses', changefreq: 'monthly', priority: 0.4 },
  ];

  setHeaders({
    'cache-control': 'max-age=0, s-maxage=3600',
    'Content-Type': 'application/xml',
  });

  return new Response(`<?xml version="1.0" encoding="UTF-8" ?>
<urlset
  xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
  xmlns:news="http://www.google.com/schemas/sitemap-news/0.9"
  xmlns:xhtml="http://www.w3.org/1999/xhtml"
  xmlns:mobile="http://www.google.com/schemas/sitemap-mobile/1.0"
  xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"
  xmlns:video="http://www.google.com/schemas/sitemap-video/1.1"
>${entries.map(renderEntry).join('')}
</urlset>
`);
};
