import type { RequestHandler } from '@sveltejs/kit';
import { WRITING_FEED_PATH, WRITING_PATH } from '#lib/constants/writing.ts';
import { writing } from '#lib/server/writing/index.ts';
import { resolveSitemapUrl } from '#lib/shared/site-url.ts';
import { writingPiecePath } from '#lib/shared/writing.ts';
import { escapeXml } from '#lib/shared/xml.ts';

export const GET: RequestHandler = ({ setHeaders }) => {
  const items = writing.pieces.map(({ slug, title, date, description }) => {
    const link = escapeXml(resolveSitemapUrl(writingPiecePath(slug)));
    return `
    <item>
      <title>${escapeXml(title)}</title>
      <link>${link}</link>
      <guid>${link}</guid>
      <pubDate>${new Date(`${date}T00:00:00Z`).toUTCString()}</pubDate>
      <description>${escapeXml(description)}</description>
    </item>`;
  });

  setHeaders({
    'cache-control': 'max-age=0, s-maxage=3600',
    'Content-Type': 'application/rss+xml; charset=utf-8',
  });

  return new Response(`<?xml version="1.0" encoding="UTF-8" ?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Bradley Shellnut</title>
    <link>${escapeXml(resolveSitemapUrl(WRITING_PATH))}</link>
    <atom:link href="${escapeXml(resolveSitemapUrl(WRITING_FEED_PATH))}" rel="self" type="application/rss+xml" />
    <description>Posts and notes by Bradley Shellnut.</description>
    <language>en-US</language>${items.join('')}
  </channel>
</rss>
`);
};
