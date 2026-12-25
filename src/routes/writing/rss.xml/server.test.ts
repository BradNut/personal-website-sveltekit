import { describe, expect, it, vi } from 'vitest';
import { bareAmpersands, parseXml, strayText, textsOf } from '#lib/server/testing/parse-xml.ts';

vi.mock('$app/env', () => ({ dev: false }));
vi.mock('virtual:writing-pieces', async () => ({ pieces: (await import('#lib/server/testing/writing-pieces.ts')).TEST_PIECES }));
vi.mock('#lib/shared/site-url.ts', () => ({ resolveSitemapUrl: (pathname: string) => `https://bradleyshellnut.com${pathname}` }));

import { GET } from './+server.ts';

async function getFeed() {
  const headers: Record<string, string> = {};
  const event = { setHeaders: (h: Record<string, string>) => Object.assign(headers, h) } as unknown as Parameters<typeof GET>[0];
  const xml = await (await GET(event)).text();
  return { xml, headers, document: parseXml(xml) };
}

describe('GET /writing/rss.xml', () => {
  it('is served as RSS', async () => {
    const { headers, xml } = await getFeed();
    expect(headers['Content-Type']).toBe('application/rss+xml; charset=utf-8');
    expect(xml.startsWith('<?xml version="1.0"')).toBe(true);
  });

  it('lists every published piece of both kinds, newest first', async () => {
    const { document } = await getFeed();
    const base = 'https://bradleyshellnut.com/writing';
    expect(textsOf(document, 'link')).toEqual([base, `${base}/a-post`, `${base}/first-note`]);
    expect(textsOf(document, 'guid')).toEqual([`${base}/a-post`, `${base}/first-note`]);
    expect(textsOf(document, 'pubDate')).toEqual(['Sun, 01 Feb 2026 00:00:00 GMT', 'Thu, 01 Jan 2026 00:00:00 GMT']);
  });

  it('escapes special characters, so readers see the text as written', async () => {
    const { document, xml } = await getFeed();
    expect(textsOf(document, 'title')).toEqual(['Bradley Shellnut', 'Tags & <angles>, "quoted"', 'First note']);
    expect(textsOf(document, 'description')).toContain("Bradley's <b> & ]]> text");
    expect(bareAmpersands(xml)).toEqual([]);
    expect(xml).not.toContain(']]>');
    expect(strayText(document, 'channel')).toBe('');
  });

  it('leaves drafts out', async () => {
    expect((await getFeed()).xml).not.toMatch(/secret/i);
  });
});
