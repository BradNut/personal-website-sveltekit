import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { timed } from '#lib/server/testing/fake-ioredis.ts';
import type { JeluReadingEvent, JeluUserBook } from '#lib/types/jelu.ts';
import type { FavoriteEntry } from '#lib/types/reading.ts';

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
const EMPTY_SUMMARY = { currentlyReading: [], recentlyFinished: [], favorites: [], mostReadSeries: [], mostReadAuthors: [], booksPerYear: [] };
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

const RECORDED = '2026-11-01T10:00:00Z';

/** A finish of the book called `title`, whose id is its title too. */
const finish = (title: string, endDate: string | null, eventType = 'FINISHED', modificationDate = RECORDED) => ({
  eventType,
  endDate,
  modificationDate,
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
      favorites: [],
      mostReadSeries: [],
      mostReadAuthors: [],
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

  it('leaves out a book finished without a date, which Jelu still reports as in progress', async () => {
    jeluHas({
      userBooks: [[userBook({ id: 'Finished', book: { title: 'Finished' } }), userBook({ id: 'Reading', book: { title: 'Reading' } })]],
      events: [[finish('Finished', null)]],
    });

    expect(titles((await service.fetchReadingSummary()).summary)).toEqual(['Reading']);
  });

  it('keeps a book that is read again after a finish with a date', async () => {
    jeluHas({ userBooks: [[userBook({ id: 'Reread', book: { title: 'Reread' } })]], events: [[finish('Reread', '2024-03-01T12:00:00Z')]] });

    expect(titles((await service.fetchReadingSummary()).summary)).toEqual(['Reread']);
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

    expect(result).toEqual({
      summary: EMPTY_SUMMARY,
      cacheControl: 'max-age=43200',
    });
    expect(fake.commands.set).toHaveBeenCalledExactlyOnceWith(expect.any(String), JSON.stringify(result.summary), 'EX', 43200);
  });

  it('serves a cached summary without asking Jelu', async () => {
    fake.commands.get.mockResolvedValue(JSON.stringify(EMPTY_SUMMARY));
    fake.commands.ttl.mockResolvedValue(600);

    expect(await service.fetchReadingSummary()).toEqual({ summary: EMPTY_SUMMARY, cacheControl: 'max-age=600' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('caches under another key once the favorites list changes, and under the same key until then', async () => {
    const keyWith = async (edit: (favorites: readonly FavoriteEntry[]) => readonly FavoriteEntry[]) => {
      vi.resetModules();
      vi.doMock('#lib/constants/reading.ts', async (importOriginal) => {
        const original = await importOriginal<typeof import('#lib/constants/reading.ts')>();
        return { ...original, FAVORITES: edit(original.FAVORITES) };
      });
      jeluWith([]);
      fake.commands.set.mockClear();
      await (await import('./jelu-api')).fetchReadingSummary();
      return fake.commands.set.mock.calls[0][0];
    };

    try {
      const key = await keyWith((favorites) => favorites);

      expect(await keyWith((favorites) => [...favorites])).toBe(key);
      expect(await keyWith((favorites) => favorites.slice(1))).not.toBe(key);
      expect(await keyWith((favorites) => favorites.toReversed())).not.toBe(key);
    } finally {
      vi.doUnmock('#lib/constants/reading.ts');
    }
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

  it('orders finishes on one date by when they were recorded, latest first, then by title', async () => {
    const noon = '2026-03-01T12:00:00Z';
    const events = [
      [
        finish('Recorded first', noon, 'FINISHED', '2026-03-01T18:00:00Z'),
        finish('B recorded last', noon, 'FINISHED', '2026-03-02T09:00:00.5Z'),
        finish('A recorded last', noon, 'FINISHED', '2026-03-02T09:00:00.5Z'),
        finish('Older', '2026-02-28T12:00:00Z', 'FINISHED', '2026-04-01T09:00:00Z'),
      ],
    ];

    expect((await summaryOf({ events })).recent).toEqual(['A recorded last', 'B recorded last', 'Recorded first']);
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

describe('fetchReadingSummary of favorites', () => {
  /** A finish of a book, without a date unless one is given. */
  const finished = (title: string, book: Partial<JeluUserBook['book']>, endDate: string | null = null) => ({
    eventType: 'FINISHED',
    endDate,
    modificationDate: RECORDED,
    userBook: { id: title, book: { ...userBook().book, series: null, image: `${title.replaceAll(' ', '-')}.jpg`, title, ...book } },
  });
  const inSeries = (name: string, numberInSeries?: number | null) => ({ series: [{ name, numberInSeries }] });
  const cosmere = { tags: [{ name: 'Fantasy' }, { name: 'Cosmere' }], authors: [{ name: 'Brandon Sanderson' }] };
  const coverOf = (title: string) => `/api/books/covers/${title.replaceAll(' ', '-')}.jpg`;

  const favoritesOf = async (lists: JeluLists) => {
    jeluHas(lists);
    return (await service.fetchReadingSummary()).summary?.favorites;
  };
  const warnings = () => vi.mocked(console.warn).mock.calls.map(([message]) => message);

  it('describes a Series with its author, finished books and the cover of its lowest-numbered one', async () => {
    const events = [
      [finished('Shift', inSeries('Silo', 2), '2025-04-12T12:00:00Z'), finished('A Silo Story', inSeries('Silo', null))],
      [finished('Wool', inSeries('Silo', 1)), finished('Other', inSeries('Silo Stories', 0))],
    ];

    expect(await favoritesOf({ events })).toEqual([{ name: 'Silo', authors: ['Pierce Brown'], bookCount: 3, cover: coverOf('Wool') }]);
  });

  it('describes a Universe by its tag, across Series and standalone books, with the cover of its named book', async () => {
    const events = [
      [
        finished('Elantris', cosmere),
        finished('The Final Empire', { ...cosmere, ...inSeries('Mistborn', 1) }),
        finished('The Way of Kings', { ...cosmere, ...inSeries('The Stormlight Archive', 1) }),
        finished('Untagged', { ...inSeries('Mistborn', 2), tags: null }),
      ],
    ];

    expect(await favoritesOf({ events })).toEqual([
      { name: 'Cosmere', authors: ['Brandon Sanderson'], bookCount: 3, cover: coverOf('The Way of Kings') },
    ]);
    expect(warnings().join()).not.toContain('The Way of Kings');
  });

  it('keeps the order of the list, whatever the order in Jelu', async () => {
    const names = ['Robot', 'Red Rising', 'Silo', 'The Dark Tower', 'The Lord of the Rings'];
    const events = [[...names.map((name) => finished(`Book of ${name}`, inSeries(name, 1))), finished('The Way of Kings', cosmere)]];

    expect((await favoritesOf({ events }))?.map(({ name }) => name)).toEqual([
      'Cosmere',
      'The Lord of the Rings',
      'The Dark Tower',
      'Silo',
      'Red Rising',
      'Robot',
    ]);
    expect(console.warn).not.toHaveBeenCalled();
  });

  it('counts number 0 and fractions as numbers, and takes the first title when no book has one', async () => {
    const events = [
      [
        finished('First', inSeries('Silo', 1)),
        finished('Prequel', inSeries('Silo', 0)),
        finished('Novella', inSeries('Silo', 0.5)),
        finished('Robot Dreams', inSeries('Robot')),
        finished('I Robot', inSeries('Robot')),
      ],
    ];

    expect((await favoritesOf({ events }))?.map(({ cover }) => cover)).toEqual([coverOf('Prequel'), coverOf('I Robot')]);
  });

  it('has no cover when its cover book has none, rather than another book of the Series', async () => {
    const events = [[finished('Wool', { ...inSeries('Silo', 1), image: null }), finished('Shift', inSeries('Silo', 2))]];

    expect(await favoritesOf({ events })).toMatchObject([{ name: 'Silo', bookCount: 2, cover: null }]);
  });

  it('keeps a Universe whose cover book is not finished, without a cover, and logs it', async () => {
    expect(await favoritesOf({ events: [[finished('Elantris', cosmere)]] })).toMatchObject([{ name: 'Cosmere', bookCount: 1, cover: null }]);
    expect(warnings()).toContainEqual(expect.stringMatching(/cover.*Cosmere.*The Way of Kings/));
  });

  it('counts a book once however often it was finished, and only finished books that were not dropped', async () => {
    const userBooks = [
      [
        userBook({ id: 'In progress', book: { title: 'In progress', ...inSeries('Silo', 0) } }),
        userBook({ id: 'Dropped', lastReadingEvent: 'DROPPED', book: { title: 'Dropped', ...inSeries('Silo', 1) } }),
      ],
    ];
    const shift = finished('Shift', inSeries('Silo', 2), '2025-01-01T12:00:00Z');
    const events = [[shift, { ...shift, endDate: null }, finished('Dropped', inSeries('Silo', 1))]];

    expect(await favoritesOf({ userBooks, events })).toMatchObject([{ name: 'Silo', bookCount: 1, cover: coverOf('Shift') }]);
  });

  it('names the author of most of the books, or everyone tied for that', async () => {
    const by = (...names: string[]) => ({ authors: names.map((name) => ({ name })) });
    const events = [
      [
        finished('One', { ...inSeries('Silo', 1), ...by('Main') }),
        finished('Two', { ...inSeries('Silo', 2), ...by('Main', 'Guest') }),
        finished('Three', { ...inSeries('Robot', 1), ...by('A', 'B') }),
        finished('Four', { ...inSeries('Red Rising', 1), authors: null }),
      ],
    ];

    expect((await favoritesOf({ events }))?.map(({ authors }) => authors)).toEqual([['Main'], [], ['A', 'B']]);
  });

  it('leaves out favorites without a finished book, and names them in one log line per refresh', async () => {
    const events = [[finished('Wool', inSeries('Silo', 1)), finished('A Psalm for the Wild-Built', inSeries('Monk and Robot', 1))]];

    expect((await favoritesOf({ events }))?.map(({ name }) => name)).toEqual(['Silo']);
    expect(warnings()).toEqual([expect.stringMatching(/Cosmere.*The Lord of the Rings.*The Dark Tower.*Red Rising.*Robot/)]);
    expect(warnings()[0]).not.toContain('Silo');
  });
});

describe('fetchReadingSummary of the most read', () => {
  type ReadBook = { series?: string[]; authors?: string[]; rating?: number | null; tags?: string[]; endDate?: string | null };

  /** A Jelu where these books, by title, are finished: without a date unless given one, and unrated unless rated. */
  const finishedBooks = (books: Record<string, ReadBook>) => ({
    userBooks: [Object.entries(books).map(([id, { rating }]) => userBook({ id, lastReadingEvent: null, userAvgRating: rating }))],
    events: [
      Object.entries(books).map(([title, { series = [], authors = [], tags = [], endDate = null }]) => {
        const event = finish(title, endDate);
        const names = { series: series.map((name) => ({ name })), authors: authors.map((name) => ({ name })), tags: tags.map((name) => ({ name })) };
        return { ...event, userBook: { ...event.userBook, book: { ...event.userBook.book, ...names } } };
      }),
    ],
  });

  const mostRead = async (lists: JeluLists) => {
    jeluHas(lists);
    const { summary } = await service.fetchReadingSummary();
    return { series: summary?.mostReadSeries, authors: summary?.mostReadAuthors };
  };
  const names = (ranking?: { name: string }[]) => ranking?.map(({ name }) => name);

  it('ranks Series and authors by their finished books, with or without a date', async () => {
    const lists = finishedBooks({
      Wool: { series: ['Silo'], authors: ['Hugh Howey'], rating: 10 },
      'Red Rising': { series: ['Red Rising'], authors: ['Pierce Brown'], endDate: '2024-01-20T12:00:00Z' },
      'Golden Son': { series: ['Red Rising'], authors: ['Pierce Brown'] },
    });

    expect(await mostRead(lists)).toEqual({
      series: [
        { name: 'Red Rising', bookCount: 2 },
        { name: 'Silo', bookCount: 1 },
      ],
      authors: [
        { name: 'Pierce Brown', bookCount: 2 },
        { name: 'Hugh Howey', bookCount: 1 },
      ],
    });
  });

  it('stops at five Series and three authors', async () => {
    const lists = finishedBooks(Object.fromEntries(['F', 'E', 'D', 'C', 'B', 'A'].map((name) => [name, { series: [name], authors: [name] }])));

    const { series, authors } = await mostRead(lists);

    expect(names(series)).toEqual(['A', 'B', 'C', 'D', 'E']);
    expect(names(authors)).toEqual(['A', 'B', 'C']);
  });

  it('breaks ties by the average rating of the rated books, then by name, with unrated entries last', async () => {
    const lists = finishedBooks({
      'Unrated 1': { series: ['A unrated'] },
      'Unrated 2': { series: ['A unrated'], rating: null },
      'Low 1': { series: ['B low'], rating: 0 },
      'Low 2': { series: ['B low'], rating: 0 },
      'Same 1': { series: ['D same'], rating: 7 },
      'Same 2': { series: ['D same'], rating: 9 },
      'Tied 1': { series: ['C tied'], rating: 8 },
      'Tied 2': { series: ['C tied'], rating: 8 },
      // Its average is 9, not 4.5: an unrated book doesn't count against it
      'Half rated 1': { series: ['E half rated'], rating: 9 },
      'Half rated 2': { series: ['E half rated'] },
    });

    expect(names((await mostRead(lists)).series)).toEqual(['E half rated', 'C tied', 'D same', 'B low', 'A unrated']);
  });

  it('puts more books before a better rating', async () => {
    const lists = finishedBooks({
      One: { authors: ['Prolific'], rating: 2 },
      Two: { authors: ['Prolific'], rating: 2 },
      Three: { authors: ['Brilliant'], rating: 10 },
    });

    expect(names((await mostRead(lists)).authors)).toEqual(['Prolific', 'Brilliant']);
  });

  it('counts a book once for each of its Series and authors, however often it was finished', async () => {
    const { userBooks, events } = finishedBooks({
      'The Talisman': { series: ['Jack Sawyer', 'Castle Rock'], authors: ['Stephen King', 'Peter Straub'] },
      'The Gunslinger': { authors: ['Stephen King', 'Stephen King'] },
    });

    expect(await mostRead({ userBooks, events: [...events, ...events] })).toEqual({
      series: [
        { name: 'Castle Rock', bookCount: 1 },
        { name: 'Jack Sawyer', bookCount: 1 },
      ],
      authors: [
        { name: 'Stephen King', bookCount: 2 },
        { name: 'Peter Straub', bookCount: 1 },
      ],
    });
  });

  it('leaves out Universes, and books that are dropped, in progress or unread', async () => {
    const { userBooks, events } = finishedBooks({
      Elantris: { authors: ['Brandon Sanderson'], tags: ['Cosmere'] },
      Dropped: { series: ['Dropped'], authors: ['Dropped'] },
    });
    const others = [
      userBook({ id: 'Dropped', lastReadingEvent: 'DROPPED' }),
      userBook({ id: 'In progress' }),
      userBook({ id: 'Unread', lastReadingEvent: null }),
    ];

    expect(await mostRead({ userBooks: [...userBooks, others], events })).toEqual({
      series: [],
      authors: [{ name: 'Brandon Sanderson', bookCount: 1 }],
    });
  });

  it('never caches or returns a rating', async () => {
    jeluHas(finishedBooks({ Wool: { series: ['Silo'], authors: ['Hugh Howey'], rating: 7.125 } }));

    const result = await service.fetchReadingSummary();

    expect(result.summary?.mostReadSeries).toHaveLength(1);
    expect(JSON.stringify([result, fake.commands.set.mock.calls])).not.toMatch(/7\.125|rating/i);
  });
});

describe('fetchReadingSummary with a limit on the wait', () => {
  const MAX_WAIT_MS = 2000;
  /** Jelu, answering only after `ms`. */
  const jeluAnswersAfter = (ms: number) =>
    fetchMock.mockImplementation(async () => {
      await new Promise((resolve) => setTimeout(resolve, ms));
      return Response.json({ content: [], totalPages: 1 });
    });

  it('is unavailable and not cacheable at the limit, while the request carries on and fills the cache', async () => {
    jeluAnswersAfter(3000);
    const settled = vi.fn();
    service.fetchReadingSummary({ maxWaitMs: MAX_WAIT_MS }).then(settled);

    await vi.advanceTimersByTimeAsync(MAX_WAIT_MS - 1);
    expect(settled).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(settled).toHaveBeenCalledExactlyOnceWith(UNAVAILABLE);
    expect(fake.commands.set).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1000);
    expect(fake.commands.set).toHaveBeenCalledExactlyOnceWith(expect.any(String), JSON.stringify(EMPTY_SUMMARY), 'EX', 43200);
  });

  it('does not shorten the wait of another caller of the same request', async () => {
    jeluAnswersAfter(3000);
    const results = Promise.all([service.fetchReadingSummary({ maxWaitMs: MAX_WAIT_MS }), service.fetchReadingSummary()]);

    await vi.advanceTimersByTimeAsync(3000);

    expect(await results).toEqual([UNAVAILABLE, { summary: EMPTY_SUMMARY, cacheControl: 'max-age=43200' }]);
    expect(requestsTo(USER_BOOKS_PATH)).toHaveLength(1);
  });

  it('gives a summary that arrives in time, and leaves no timer running', async () => {
    jeluWith([userBook()]);

    expect(titles((await service.fetchReadingSummary({ maxWaitMs: MAX_WAIT_MS })).summary)).toEqual(['Golden Son']);
    // The fake Redis keeps a 500 ms timer per command; whatever is left after that is ours
    await vi.advanceTimersByTimeAsync(500);
    expect(vi.getTimerCount()).toBe(0);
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
