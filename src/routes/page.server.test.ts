import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CurrentlyReadingBook, ReadingResult, ReadingSummary } from '#lib/types/reading.ts';

vi.mock('./$types', () => ({}));
vi.mock('$app/env', () => ({ dev: false }));
vi.mock('virtual:writing-pieces', async () => ({ pieces: (await import('#lib/server/testing/writing-pieces.ts')).TEST_PIECES }));

const mockArticle = {
  title: 'Article 1',
  url: new URL('https://example.com/a1'),
  domain_name: 'example.com',
  hashed_url: 'hash1',
  reading_time: 5,
  preview_picture: '',
  tags: [],
  created_at: new Date('2024-01-01T00:00:00.000Z'),
  updated_at: new Date('2024-01-02T00:00:00.000Z'),
  archived_at: null,
};
const mockArticles = { articles: [mockArticle], currentPage: 1, totalPages: 1, limit: 3, totalArticles: 1, cacheControl: 'max-age=120' };
const emptyNoCacheArticles = { articles: [], currentPage: 1, totalPages: 0, limit: 3, totalArticles: 0, cacheControl: 'no-cache' };
const fetchArticlesMock = vi.fn();
vi.mock('#lib/services/articles-api.ts', () => ({
  fetchArticles: (...args: unknown[]) => fetchArticlesMock(...args),
}));

const fetchReadingSummary = vi.hoisted(() => vi.fn<(options?: { maxWaitMs?: number }) => Promise<ReadingResult>>());
vi.mock('#lib/services/jelu-api.ts', () => ({ fetchReadingSummary }));

const bookInProgress = (id: string): CurrentlyReadingBook => ({
  id,
  title: `Book ${id}`,
  authors: [],
  series: [],
  cover: null,
  url: null,
  percentRead: null,
});

/** A summary with these books in progress, and other sections the home page has no use for. */
const summaryWith = (currentlyReading: CurrentlyReadingBook[]): ReadingSummary => ({
  currentlyReading,
  recentlyFinished: [{ ...bookInProgress('finished'), title: 'Finished book' }],
  favorites: [],
  mostReadSeries: [],
  mostReadAuthors: [],
  booksPerYear: [{ year: 2026, count: 1 }],
});

import { load } from './+page.server.js';

const mockAlbums = [{ title: 'Album 1', url: 'https://bandcamp.com/1', artwork: '', artist: 'A' }];

function makeLoadArgs(originUrl = 'http://localhost') {
  const capturedHeaders: Record<string, string> = {};
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce({ json: async () => mockAlbums })
    .mockResolvedValueOnce({ json: async () => mockArticles });

  const url = new URL('/', originUrl);
  return {
    args: {
      fetch: fetchMock,
      setHeaders: (h: Record<string, string>) => Object.assign(capturedHeaders, h),
      url,
      request: new Request(url),
      route: { id: '/' },
      params: {},
      isDataRequest: false,
      isSubRequest: false,
    } as unknown as Parameters<typeof load>[0],
    fetchMock,
    capturedHeaders,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  fetchArticlesMock.mockResolvedValue(mockArticles);
  fetchReadingSummary.mockResolvedValue({ summary: summaryWith([]), cacheControl: 'max-age=43200' });
});

describe('load (root page)', () => {
  it('fetches albums and articles, sets cache headers', async () => {
    const { args, fetchMock, capturedHeaders } = makeLoadArgs();
    const result = (await load(args)) as Record<string, unknown>;

    expect(fetchMock).toHaveBeenCalledWith('/api/bandcamp/albums');
    expect(fetchArticlesMock).toHaveBeenCalledWith({ page: '1', limit: '3' });
    expect(capturedHeaders['cache-control']).toBe('max-age=43200');
    expect(result.albums).toEqual(mockAlbums);
    expect(result.articlesData).toEqual(mockArticles);
    expect(result.metaTagsChild).toBeDefined();
    expect(result.latestWriting).toMatchObject([{ slug: 'a-post' }, { slug: 'first-note' }]);
  });

  it('asks for everything at once, and waits at most 2 seconds for the books', async () => {
    const { args, fetchMock } = makeLoadArgs();
    fetchMock.mockReset().mockReturnValue(new Promise(() => {}));
    load(args);

    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/api/bandcamp/albums'));
    expect(fetchArticlesMock).toHaveBeenCalledOnce();
    expect(fetchReadingSummary).toHaveBeenCalledExactlyOnceWith({ maxWaitMs: 2000 });
  });

  it('sends no-cache when the articles result is marked no-cache', async () => {
    fetchArticlesMock.mockResolvedValueOnce(emptyNoCacheArticles);
    const { args, capturedHeaders } = makeLoadArgs();
    await load(args);

    expect(capturedHeaders['cache-control']).toBe('no-cache');
  });

  it('sends only the first three books in progress', async () => {
    const currentlyReading = ['1', '2', '3', '4'].map(bookInProgress);
    fetchReadingSummary.mockResolvedValueOnce({ summary: summaryWith(currentlyReading), cacheControl: 'max-age=43200' });
    const { args, capturedHeaders } = makeLoadArgs();
    const result = (await load(args)) as Record<string, unknown>;

    expect(result.currentlyReading).toMatchObject([{ id: '1' }, { id: '2' }, { id: '3' }]);
    expect(JSON.stringify(result)).not.toMatch(/Book 4|Finished book|booksPerYear/);
    expect(capturedHeaders['cache-control']).toBe('max-age=43200');
  });

  it('has no books, but everything else, after a Jelu failure, and is not cached', async () => {
    fetchReadingSummary.mockResolvedValueOnce({ summary: null, cacheControl: 'no-cache' });
    const { args, capturedHeaders } = makeLoadArgs();
    const result = (await load(args)) as Record<string, unknown>;

    expect(result.currentlyReading).toEqual([]);
    expect(result.albums).toEqual(mockAlbums);
    expect(result.articlesData).toEqual(mockArticles);
    expect(capturedHeaders['cache-control']).toBe('no-cache');
  });

  it('has no books but stays cacheable when Jelu is not configured', async () => {
    fetchReadingSummary.mockResolvedValueOnce({ summary: null, cacheControl: 'max-age=43200' });
    const { args, capturedHeaders } = makeLoadArgs();
    const result = (await load(args)) as Record<string, unknown>;

    expect(result.currentlyReading).toEqual([]);
    expect(capturedHeaders['cache-control']).toBe('max-age=43200');
  });

  it('uses PUBLIC_SITE_URL fallback for prerender origin', async () => {
    const { args } = makeLoadArgs('http://prerender.internal'); // NOSONAR - internal test fixture
    const result = (await load(args)) as Record<string, unknown>;
    const meta = result.metaTagsChild as Record<string, unknown>;

    // ENV.PUBLIC_SITE_URL from .env.test, or hardcoded fallback
    expect(meta.url).toBeTruthy();
    expect(meta.url).not.toContain('prerender');
  });

  it('includes correct meta tag structure', async () => {
    const { args } = makeLoadArgs();
    const result = (await load(args)) as Record<string, unknown>;
    const meta = result.metaTagsChild as Record<string, unknown>;

    expect(meta.title).toBe('Home');
    expect((meta.openGraph as Record<string, unknown>)?.type).toBe('website');
    expect((meta.twitter as Record<string, unknown>)?.card).toBe('summary_large_image');
  });

  it('OG and Twitter images share the same URL', async () => {
    const { args } = makeLoadArgs();
    const result = (await load(args)) as Record<string, unknown>;
    const meta = result.metaTagsChild as Record<string, unknown>;

    const ogImage = ((meta.openGraph as Record<string, unknown>)?.images as Array<Record<string, unknown>>)?.[0]?.url;
    const twitterImage = (meta.twitter as Record<string, unknown>)?.image;

    expect(ogImage).toBeTruthy();
    expect(ogImage).toBe(twitterImage);
  });
});
