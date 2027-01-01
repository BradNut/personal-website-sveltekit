import { describe, expect, it, vi } from 'vitest';
import { bareAmpersands, parseXml, strayText, textsOf } from '#lib/server/testing/parse-xml.ts';

vi.mock('$app/env', () => ({ dev: false }));
vi.mock('virtual:writing-pieces', async () => ({ pieces: (await import('#lib/server/testing/writing-pieces.ts')).TEST_PIECES }));

const fetchArticlesMock = vi.fn();
vi.mock('#lib/services/articles-api.ts', () => ({
  fetchArticles: (...args: unknown[]) => fetchArticlesMock(...args),
}));

vi.mock('#lib/shared/site-url.ts', () => ({
  resolveSitemapUrl: (pathname: string) => `https://bradleyshellnut.com${pathname}`,
}));

import { GET } from './+server.js';

const base = 'https://bradleyshellnut.com';

function makeEvent(totalPages = 2) {
  const capturedHeaders: Record<string, string> = {};
  fetchArticlesMock.mockResolvedValue({ totalPages });

  return {
    event: {
      setHeaders: (h: Record<string, string>) => Object.assign(capturedHeaders, h),
    } as unknown as Parameters<typeof GET>[0],
    capturedHeaders,
  };
}

describe('GET /sitemap.xml', () => {
  it('builds sitemap URLs from the configured public site URL', async () => {
    const { capturedHeaders, event } = makeEvent();

    const response = await GET(event);
    const xml = await response.text();

    expect(fetchArticlesMock).toHaveBeenCalledWith({});
    expect(capturedHeaders['Content-Type']).toBe('application/xml');
    expect(xml).toContain(`<loc>${base}/</loc>`);
    expect(xml).toContain(`<loc>${base}/about</loc>`);
    expect(xml).toContain(`<loc>${base}/articles/1</loc>`);
    expect(xml).toContain(`<loc>${base}/articles/2</loc>`);
    expect(xml).toContain(`<loc>${base}/reading</loc>`);
    expect(xml).toContain(`<loc>${base}/uses</loc>`);
  });

  it('is well formed, with nothing between the entries', async () => {
    const xml = await (await GET(makeEvent(3).event)).text();
    const document = parseXml(xml);

    expect(xml.startsWith('<?xml version="1.0"')).toBe(true);
    expect(strayText(document, 'urlset')).toBe('');
    expect(bareAmpersands(xml)).toEqual([]);
    expect(textsOf(document, 'loc').filter((loc) => /\/articles\/\d+$/.test(loc))).toHaveLength(3);
  });

  it('uses the namespace addresses the standard defines, which start with http://', async () => {
    const xml = await (await GET(makeEvent().event)).text();
    const namespaces = [...xml.matchAll(/xmlns(?::\w+)?="([^"]+)"/g)].map(([, address]) => address);

    expect(namespaces).toContain('http://www.sitemaps.org/schemas/sitemap/0.9');
    expect(namespaces.filter((address) => !address.startsWith('http://'))).toEqual([]);
  });

  it('lists the Writing section and every published piece, but no drafts or Writing Tag pages', async () => {
    const xml = await (await GET(makeEvent().event)).text();
    const document = parseXml(xml);

    const writingUrls = textsOf(document, 'loc').filter((loc) => loc.startsWith(`${base}/writing`));
    expect(writingUrls).toEqual([`${base}/writing`, `${base}/writing/a-post`, `${base}/writing/first-note`]);
    expect(textsOf(document, 'lastmod')).toEqual(['2026-02-03', '2026-01-01']);
  });
});
