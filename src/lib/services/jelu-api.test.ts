import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { timed } from '#lib/server/testing/fake-ioredis.ts';
import type { JeluUserBook } from '#lib/types/jelu.ts';

const JELU_URL = 'https://jelu.example.test';
const TOKEN = 'fake-jelu-token';

const env = vi.hoisted(() => ({
  USE_REDIS_CACHE: true,
  REDIS_URI: 'redis://test-host:6379',
  JELU_URL: undefined as string | undefined,
  JELU_API_TOKEN: undefined as string | undefined,
}));
vi.mock('varlock/env', () => ({ initVarlockEnv: vi.fn(), ENV: env }));

// Fake the ioredis boundary so the real redisService (and its fail-open handling) runs
const { fake } = await vi.hoisted(async () => {
  const { createFakeIoredis } = await import('#lib/server/testing/fake-ioredis.ts');
  return { fake: createFakeIoredis() };
});
vi.mock('ioredis', () => ({ Redis: fake.Redis }));
vi.mock('$app/env', () => ({ building: false }));

const fetchMock = vi.fn();
const UNAVAILABLE = { summary: null, cacheControl: 'no-cache' };

// The service keeps module-level state (shared request, cool-down), so load a fresh copy per test.
let service: typeof import('./jelu-api');

type UserBookOverrides = Partial<Omit<JeluUserBook, 'book'>> & { book?: Partial<JeluUserBook['book']> };

const userBook = ({ book, ...overrides }: UserBookOverrides = {}): JeluUserBook => ({
  id: 'user-book-1',
  modificationDate: '2026-11-01T10:00:00Z',
  lastReadingEvent: 'CURRENTLY_READING',
  percentRead: 42,
  ...overrides,
  book: {
    title: 'Golden Son',
    isbn10: '0345539818',
    isbn13: '9780345539816',
    image: 'golden-son-1a2b.jpg',
    authors: [{ name: 'Pierce Brown' }],
    series: [{ name: 'Red Rising', numberInSeries: 2 }],
    ...book,
  },
});

/** A Jelu that splits `pages` as given and answers any page out of order. */
function jeluWith(...pages: JeluUserBook[][]) {
  fetchMock.mockImplementation(async (url: URL) =>
    Response.json({ content: pages[Number(url.searchParams.get('page'))] ?? [], totalPages: pages.length }),
  );
}

const titles = (summary: { currentlyReading: { title: string }[] } | null) => summary?.currentlyReading.map(({ title }) => title);
const logged = () => JSON.stringify([vi.mocked(console.error).mock.calls, vi.mocked(console.warn).mock.calls, vi.mocked(console.log).mock.calls]);

beforeEach(async () => {
  vi.resetAllMocks();
  vi.resetModules();
  vi.stubGlobal('fetch', fetchMock);
  env.JELU_URL = JELU_URL;
  env.JELU_API_TOKEN = TOKEN;
  service = await import('./jelu-api');
  vi.useFakeTimers();
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
  fake.commands.get.mockResolvedValue(null);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('fetchReadingSummary', () => {
  it('describes a book in progress, with its cover on this origin', async () => {
    jeluWith([userBook()]);

    const { summary, cacheControl } = await service.fetchReadingSummary();

    expect(summary).toEqual({
      currentlyReading: [
        {
          id: 'user-book-1',
          title: 'Golden Son',
          authors: ['Pierce Brown'],
          series: [{ name: 'Red Rising', number: 2 }],
          cover: '/api/books/covers/golden-son-1a2b.jpg',
          url: 'https://openlibrary.org/isbn/9780345539816',
          percentRead: 42,
        },
      ],
    });
    expect(cacheControl).toBe('max-age=43200');
  });

  it('asks Jelu with the token', async () => {
    jeluWith([userBook()]);

    await service.fetchReadingSummary();

    const [url, init] = fetchMock.mock.calls[0];
    expect(`${url.origin}${url.pathname}`).toBe(`${JELU_URL}/api/v1/userbooks`);
    expect(new Headers(init.headers).get('authorization')).toBe(`Bearer ${TOKEN}`);
  });

  it('follows every page and lists the most recently updated book first', async () => {
    jeluWith(
      [userBook({ id: '1', modificationDate: '2026-10-01T00:00:00Z', book: { title: 'Oldest' } })],
      [userBook({ id: '2', modificationDate: '2026-12-01T00:00:00.5Z', book: { title: 'Newest' } })],
      [userBook({ id: '3', modificationDate: '2026-11-01T00:00:00Z', book: { title: 'Middle' } })],
    );

    const { summary } = await service.fetchReadingSummary();

    expect(titles(summary)).toEqual(['Newest', 'Middle', 'Oldest']);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('leaves out dropped, finished and unread books', async () => {
    jeluWith([
      userBook({ lastReadingEvent: 'DROPPED', book: { title: 'Dropped' } }),
      userBook({ lastReadingEvent: 'FINISHED', book: { title: 'Finished' } }),
      userBook({ lastReadingEvent: null, book: { title: 'Unread' } }),
      userBook({ book: { title: 'In progress' } }),
    ]);

    expect(titles((await service.fetchReadingSummary()).summary)).toEqual(['In progress']);
  });

  it('handles a book without a cover, ISBN, Series, authors or progress', async () => {
    jeluWith([userBook({ percentRead: null, book: { image: null, isbn10: null, isbn13: '', series: null, authors: null } })]);

    const { summary } = await service.fetchReadingSummary();

    expect(summary?.currentlyReading[0]).toMatchObject({ cover: null, url: null, series: [], authors: [], percentRead: null });
  });

  it('uses the ISBN-10 when there is no ISBN-13', async () => {
    jeluWith([userBook({ book: { isbn13: null } })]);

    expect((await service.fetchReadingSummary()).summary?.currentlyReading[0].url).toBe('https://openlibrary.org/isbn/0345539818');
  });

  it('keeps a Series without a number, and numbers such as 0 and 2.5', async () => {
    const series = [
      { name: 'Unnumbered', numberInSeries: null },
      { name: 'Prequel', numberInSeries: 0 },
      { name: 'Novella', numberInSeries: 2.5 },
    ];
    jeluWith([userBook({ book: { series } })]);

    expect((await service.fetchReadingSummary()).summary?.currentlyReading[0].series).toEqual([
      { name: 'Unnumbered', number: null },
      { name: 'Prequel', number: 0 },
      { name: 'Novella', number: 2.5 },
    ]);
  });

  it.each([
    [0, null],
    [-5, null],
    [1, 1],
    [120, 100],
  ])('reads a recorded progress of %d as %s', async (percentRead, expected) => {
    jeluWith([userBook({ percentRead })]);

    expect((await service.fetchReadingSummary()).summary?.currentlyReading[0].percentRead).toBe(expected);
  });

  it.each(['../secret.jpg', 'covers/a.jpg', '.hidden.png', 'https://evil.test/a.jpg', 'notes.txt', 'cover.svg'])(
    'treats the unsafe cover name %s as no cover',
    async (image) => {
      jeluWith([userBook({ book: { image } })]);

      expect((await service.fetchReadingSummary()).summary?.currentlyReading[0].cover).toBeNull();
    },
  );

  it('caches the summary for 12 hours, also when nothing is in progress', async () => {
    jeluWith([]);

    const result = await service.fetchReadingSummary();

    expect(result).toEqual({ summary: { currentlyReading: [] }, cacheControl: 'max-age=43200' });
    expect(fake.commands.set).toHaveBeenCalledExactlyOnceWith(expect.any(String), JSON.stringify(result.summary), 'EX', 43200);
  });

  it('serves a cached summary without asking Jelu', async () => {
    const cached = { currentlyReading: [] };
    fake.commands.get.mockResolvedValue(JSON.stringify(cached));
    fake.commands.ttl.mockResolvedValue(600);

    expect(await service.fetchReadingSummary()).toEqual({ summary: cached, cacheControl: 'max-age=600' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('shares one request between concurrent callers', async () => {
    jeluWith([userBook()]);

    const results = await Promise.all([service.fetchReadingSummary(), service.fetchReadingSummary()]);

    expect(results.map(({ summary }) => titles(summary))).toEqual([['Golden Son'], ['Golden Son']]);
    expect(fetchMock).toHaveBeenCalledOnce();
  });
});

describe('fetchReadingSummary without Jelu configured', () => {
  it.each(['JELU_URL', 'JELU_API_TOKEN'] as const)('is unavailable but cacheable, and logs nothing, when %s is unset', async (name) => {
    env[name] = undefined;

    expect(await service.fetchReadingSummary()).toEqual({ summary: null, cacheControl: 'max-age=43200' });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(logged()).toBe('[[],[],[]]');
  });
});

describe('fetchReadingSummary when Jelu fails', () => {
  it.each([401, 403])('gives up at once on a rejected token (%d), and never logs or caches it', async (status) => {
    fetchMock.mockImplementation(async () => new Response(`Bad token ${TOKEN}`, { status }));

    expect(await service.fetchReadingSummary()).toEqual(UNAVAILABLE);

    expect(fetchMock).toHaveBeenCalledOnce();
    expect(fake.commands.set).not.toHaveBeenCalled();
    expect(logged()).toContain(`${status}`);
    expect(logged()).not.toContain(TOKEN);
  });

  it('retries a passing server error', async () => {
    fetchMock.mockResolvedValueOnce(new Response('', { status: 502 }));
    fetchMock.mockResolvedValueOnce(Response.json({ content: [userBook()], totalPages: 1 }));

    const { value } = await timed(service.fetchReadingSummary());

    expect(titles(value.summary)).toEqual(['Golden Son']);
  });

  it('is unavailable, not partly filled, when a later page fails', async () => {
    fetchMock.mockImplementation(async (url: URL) =>
      url.searchParams.get('page') === '0' ? Response.json({ content: [userBook()], totalPages: 2 }) : new Response('', { status: 404 }),
    );

    expect(await service.fetchReadingSummary()).toEqual(UNAVAILABLE);
    expect(fake.commands.set).not.toHaveBeenCalled();
  });

  it('is unavailable when the answer is not a page of books', async () => {
    fetchMock.mockImplementation(async () => Response.json({ message: 'Sign in' }));

    const { value } = await timed(service.fetchReadingSummary());

    expect(value).toEqual(UNAVAILABLE);
    expect(fake.commands.set).not.toHaveBeenCalled();
  });

  it('gives up after 10 seconds when Jelu never answers', async () => {
    // Vitest's fake clock doesn't drive the native AbortSignal.timeout
    vi.spyOn(AbortSignal, 'timeout').mockImplementation((ms) => {
      const controller = new AbortController();
      setTimeout(() => controller.abort(new DOMException('The operation was aborted due to timeout', 'TimeoutError')), ms);
      return controller.signal;
    });
    fetchMock.mockImplementation(
      (_url: URL, { signal }: { signal: AbortSignal }) => new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason))),
    );

    const settled = vi.fn();
    service.fetchReadingSummary().then(settled);
    await vi.advanceTimersByTimeAsync(10_000);

    expect(settled).toHaveBeenCalledWith(UNAVAILABLE);
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('leaves Jelu alone for 5 minutes after a failure, then asks again', async () => {
    fetchMock.mockImplementation(async () => new Response('', { status: 401 }));
    await service.fetchReadingSummary();
    jeluWith([userBook()]);
    fetchMock.mockClear();

    await vi.advanceTimersByTimeAsync(4 * 60 * 1000);
    expect(await service.fetchReadingSummary()).toEqual(UNAVAILABLE);
    expect(fetchMock).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(60 * 1000);
    expect(titles((await service.fetchReadingSummary()).summary)).toEqual(['Golden Son']);
  });
});

describe('fetchCover', () => {
  const image = (type: string) => new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': type, 'set-cookie': 'session=1' } });

  it('passes on an image, but not the token or the other headers', async () => {
    fetchMock.mockResolvedValue(image('image/jpeg'));

    const response = await service.fetchCover('golden-son-1a2b.jpg');

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe(`${JELU_URL}/files/golden-son-1a2b.jpg`);
    expect(JSON.stringify(init)).not.toContain(TOKEN);
    expect(Object.fromEntries(response?.headers ?? [])).toEqual({
      'cache-control': 'max-age=604800',
      'content-type': 'image/jpeg',
      'x-content-type-options': 'nosniff',
    });
    expect(new Uint8Array((await response?.arrayBuffer()) ?? [])).toEqual(new Uint8Array([1, 2, 3]));
  });

  it.each(['../jelu.db', '..', 'a/b.jpg', 'a%2Fb.jpg', '.env.png', 'cover.svg', 'cover.jpg?x=1', ''])(
    'refuses the name "%s" without asking Jelu',
    async (file) => {
      expect(await service.fetchCover(file)).toBeNull();
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it.each(['text/html', 'image/svg+xml', 'application/octet-stream'])('refuses a %s response', async (type) => {
    fetchMock.mockResolvedValue(image(type));
    expect(await service.fetchCover('a.jpg')).toBeNull();
  });

  it('has no cover when Jelu answers with an error, is unreachable or is not configured', async () => {
    fetchMock.mockResolvedValueOnce(new Response('missing', { status: 404, headers: { 'content-type': 'image/jpeg' } }));
    expect(await service.fetchCover('a.jpg')).toBeNull();

    fetchMock.mockRejectedValueOnce(new TypeError('fetch failed'));
    expect(await service.fetchCover('a.jpg')).toBeNull();

    fetchMock.mockClear();
    env.JELU_URL = undefined;
    expect(await service.fetchCover('a.jpg')).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
