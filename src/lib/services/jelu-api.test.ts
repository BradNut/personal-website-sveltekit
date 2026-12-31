import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { timed } from '#lib/server/testing/fake-ioredis.ts';
import type { JeluReadingEvent, JeluUserBook } from '#lib/types/jelu.ts';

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

type JeluLists = { userBooks?: JeluUserBook[][]; events?: (JeluReadingEvent & { eventType: string })[][] };

const USER_BOOKS_PATH = '/api/v1/userbooks';
const EVENTS_PATH = '/api/v1/reading-events/me';

/** A Jelu with these lists, each split into pages as given. It only returns the event types it is asked for. */
function jeluHas({ userBooks = [], events = [] }: JeluLists) {
  fetchMock.mockImplementation(async ({ pathname, searchParams }: URL) => {
    const types = searchParams.getAll('eventTypes');
    const pages: unknown[][] =
      pathname === EVENTS_PATH ? events.map((page) => page.filter(({ eventType }) => types.length === 0 || types.includes(eventType))) : userBooks;
    return Response.json({ content: pages[Number(searchParams.get('page'))] ?? [], totalPages: pages.length });
  });
}

const jeluWith = (...userBooks: JeluUserBook[][]) => jeluHas({ userBooks });
const requestsTo = (path: string) => fetchMock.mock.calls.filter(([url]) => url.pathname === path);

/** A finish of the book called `title`, whose id is its title too. */
const finish = (title: string, endDate: string | null, eventType = 'FINISHED') => ({
  eventType,
  endDate,
  userBook: { id: title, book: userBook({ book: { title } }).book },
});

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
      recentlyFinished: [],
      booksPerYear: [],
    });
    expect(cacheControl).toBe('max-age=43200');
  });

  it('asks Jelu with the token', async () => {
    jeluWith([userBook()]);

    await service.fetchReadingSummary();

    const asked = fetchMock.mock.calls.map(([url, init]) => [`${url.origin}${url.pathname}`, new Headers(init.headers).get('authorization')]);
    expect(asked).toEqual([
      [`${JELU_URL}${USER_BOOKS_PATH}`, `Bearer ${TOKEN}`],
      [`${JELU_URL}${EVENTS_PATH}`, `Bearer ${TOKEN}`],
    ]);
  });

  it('follows every page and lists the most recently updated book first', async () => {
    jeluWith(
      [userBook({ id: '1', modificationDate: '2026-10-01T00:00:00Z', book: { title: 'Oldest' } })],
      [userBook({ id: '2', modificationDate: '2026-12-01T00:00:00.5Z', book: { title: 'Newest' } })],
      [userBook({ id: '3', modificationDate: '2026-11-01T00:00:00Z', book: { title: 'Middle' } })],
    );

    const { summary } = await service.fetchReadingSummary();

    expect(titles(summary)).toEqual(['Newest', 'Middle', 'Oldest']);
    expect(requestsTo(USER_BOOKS_PATH)).toHaveLength(3);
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

  it('caches the summary for 12 hours, also when every section is empty', async () => {
    jeluWith([]);

    const result = await service.fetchReadingSummary();

    expect(result).toEqual({ summary: { currentlyReading: [], recentlyFinished: [], booksPerYear: [] }, cacheControl: 'max-age=43200' });
    expect(fake.commands.set).toHaveBeenCalledExactlyOnceWith(expect.any(String), JSON.stringify(result.summary), 'EX', 43200);
  });

  it('serves a cached summary without asking Jelu', async () => {
    const cached = { currentlyReading: [], recentlyFinished: [], booksPerYear: [] };
    fake.commands.get.mockResolvedValue(JSON.stringify(cached));
    fake.commands.ttl.mockResolvedValue(600);

    expect(await service.fetchReadingSummary()).toEqual({ summary: cached, cacheControl: 'max-age=600' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('shares one request between concurrent callers', async () => {
    jeluWith([userBook()]);

    const results = await Promise.all([service.fetchReadingSummary(), service.fetchReadingSummary()]);

    expect(results.map(({ summary }) => titles(summary))).toEqual([['Golden Son'], ['Golden Son']]);
    expect(requestsTo(USER_BOOKS_PATH)).toHaveLength(1);
    expect(requestsTo(EVENTS_PATH)).toHaveLength(1);
  });
});

describe('fetchReadingSummary of finished books', () => {
  const summaryOf = async (lists: JeluLists) => {
    jeluHas(lists);
    const { summary } = await service.fetchReadingSummary();
    return { recent: summary?.recentlyFinished.map(({ title }) => title), perYear: summary?.booksPerYear };
  };

  it('describes the three latest, by finish date, from every page of events', async () => {
    const events = [
      [finish('Second', '2026-03-01T12:00:00Z'), finish('Oldest', '2024-01-01T12:00:00Z')],
      [finish('Fourth', '2025-05-01T12:00:00Z'), finish('Latest', '2026-04-01T12:00:00Z')],
      [finish('Third', '2025-06-01T12:00:00Z')],
    ];

    const { recent, perYear } = await summaryOf({ events });

    expect(recent).toEqual(['Latest', 'Second', 'Third']);
    expect(perYear).toEqual([
      { year: 2026, count: 2 },
      { year: 2025, count: 2 },
      { year: 2024, count: 1 },
    ]);
  });

  it('gives a finished book its cover, authors, Series and link', async () => {
    jeluHas({ events: [[finish('Golden Son', '2026-03-01T12:00:00Z')]] });

    expect((await service.fetchReadingSummary()).summary?.recentlyFinished).toEqual([
      {
        id: 'Golden Son',
        title: 'Golden Son',
        authors: ['Pierce Brown'],
        series: [{ name: 'Red Rising', number: 2 }],
        cover: '/api/books/covers/golden-son-1a2b.jpg',
        url: 'https://openlibrary.org/isbn/9780345539816',
      },
    ]);
  });

  it('leaves out finishes without a date', async () => {
    expect(await summaryOf({ events: [[finish('Undated', null), finish('Dated', '2025-06-01T12:00:00Z')]] })).toEqual({
      recent: ['Dated'],
      perYear: [{ year: 2025, count: 1 }],
    });
    expect(await summaryOf({ events: [[finish('Undated', null)]] })).toEqual({ recent: [], perYear: [] });
  });

  it("counts a finish in the year of Jelu's own calendar date, whatever the UTC date", async () => {
    const events = [
      [
        finish('Late on December 31, west of UTC', '2025-12-31T23:30:00-06:00'),
        finish('Early on January 1, east of UTC', '2025-01-01T00:15:00+09:00'),
        finish('Noon on January 1', '2024-01-01T12:00:00Z'),
      ],
    ];

    expect((await summaryOf({ events })).perYear).toEqual([
      { year: 2025, count: 2 },
      { year: 2024, count: 1 },
    ]);
  });

  it('lists only years with a finish, so not a new year or a gap', async () => {
    vi.setSystemTime('2027-01-02T12:00:00Z');
    const events = [[finish('A', '2026-12-30T12:00:00Z'), finish('B', '2023-02-01T12:00:00Z')]];

    expect((await summaryOf({ events })).perYear).toEqual([
      { year: 2026, count: 1 },
      { year: 2023, count: 1 },
    ]);
  });

  it('leaves out dropped books, also one finished before it was dropped', async () => {
    const userBooks = [[userBook({ id: 'Dropped later', lastReadingEvent: 'DROPPED' }), userBook({ id: 'Kept', lastReadingEvent: 'FINISHED' })]];
    const events = [
      [finish('Never finished', '2026-05-01T12:00:00Z', 'DROPPED'), finish('Dropped later', '2026-04-01T12:00:00Z')],
      [finish('Kept', '2026-03-01T12:00:00Z')],
    ];

    expect(await summaryOf({ userBooks, events })).toEqual({ recent: ['Kept'], perYear: [{ year: 2026, count: 1 }] });
  });

  it('shows a book finished twice once, at its latest finish', async () => {
    const events = [
      [finish('Reread', '2026-04-01T12:00:00Z'), finish('Other', '2026-02-01T12:00:00Z'), finish('Reread', '2026-01-01T12:00:00Z')],
      [finish('Older', '2025-04-01T12:00:00Z')],
    ];

    expect((await summaryOf({ events })).recent).toEqual(['Reread', 'Other', 'Older']);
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

    expect(requestsTo(USER_BOOKS_PATH)).toHaveLength(1);
    expect(requestsTo(EVENTS_PATH)).toHaveLength(1);
    expect(fake.commands.set).not.toHaveBeenCalled();
    expect(logged()).toContain(`${status}`);
    expect(logged()).not.toContain(TOKEN);
  });

  it('retries a passing server error', async () => {
    jeluWith([userBook()]);
    fetchMock.mockResolvedValueOnce(new Response('', { status: 502 }));

    const { value } = await timed(service.fetchReadingSummary());

    expect(titles(value.summary)).toEqual(['Golden Son']);
  });

  it.each([USER_BOOKS_PATH, EVENTS_PATH])('is unavailable, not partly filled, when a later page of %s fails', async (path) => {
    fetchMock.mockImplementation(async ({ pathname, searchParams }: URL) => {
      if (searchParams.get('page') !== '0') return new Response('', { status: 404 });
      return Response.json({ content: [], totalPages: pathname === path ? 2 : 1 });
    });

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
    // Both lists were asked for at once, so they share the 10 seconds
    expect(fetchMock).toHaveBeenCalledTimes(2);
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
