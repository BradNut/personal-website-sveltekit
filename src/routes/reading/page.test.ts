import { render } from 'svelte/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReadingResult } from '#lib/services/jelu-api.ts';
import type { Book, Favorite, ReadingSummary } from '#lib/types/reading.ts';

vi.mock('./$types', () => ({}));
const fetchReadingSummary = vi.hoisted(() => vi.fn<() => Promise<ReadingResult>>());
vi.mock('#lib/services/jelu-api.ts', () => ({ fetchReadingSummary }));

import { load } from './+page.server.ts';
import Page from './+page.svelte';

const setHeaders = vi.fn();

const NOTHING: ReadingSummary = {
  currentlyReading: [],
  recentlyFinished: [],
  favorites: [],
  mostReadSeries: [],
  mostReadAuthors: [],
  booksPerYear: [],
};
const book: Book = { id: '1', title: 'Wool', authors: ['Hugh Howey'], series: [], cover: null, url: null };
const favorite: Favorite = { name: 'Silo', authors: ['Hugh Howey'], bookCount: 1, cover: null };

const headings = (body: string) => [...body.matchAll(/<h2[^>]*>([^<]*)/g)].map(([, text]) => text);

/** What a reader gets for a reading result: the load's headers and the rendered page. */
async function openPage(result: ReadingResult) {
  fetchReadingSummary.mockResolvedValue(result);
  const url = new URL('http://localhost/reading');
  // Sentry wraps every load and reads the request and route
  const data = await load({ url, setHeaders, request: new Request(url), route: { id: '/reading' } } as never);
  return render(Page, { props: { data } as never }).body;
}

describe('/reading', () => {
  beforeEach(() => setHeaders.mockReset());

  it('says so when reading data is unavailable, and is not cached after a failure', async () => {
    const body = await openPage({ summary: null, cacheControl: 'no-cache' });

    expect(body).toContain('unavailable');
    expect(setHeaders).toHaveBeenCalledWith({ 'cache-control': 'no-cache' });
  });

  it('shows every section in order', async () => {
    const summary = {
      currentlyReading: [{ ...book, percentRead: null }],
      recentlyFinished: [book],
      favorites: [favorite],
      mostReadSeries: [{ name: 'Silo', bookCount: 1 }],
      mostReadAuthors: [{ name: 'Hugh Howey', bookCount: 1 }],
      booksPerYear: [{ year: 2026, count: 1 }],
    };

    expect(headings(await openPage({ summary, cacheControl: 'max-age=43200' }))).toEqual([
      'Currently reading',
      'Recently finished',
      'Favorites',
      'Most read',
      'Books per year',
    ]);
  });

  it.each<[string, Partial<ReadingSummary>]>([
    ['Currently reading', { currentlyReading: [{ ...book, percentRead: null }] }],
    ['Recently finished', { recentlyFinished: [book] }],
    ['Favorites', { favorites: [favorite] }],
    ['Most read', { mostReadSeries: [{ name: 'Silo', bookCount: 1 }] }],
    ['Most read', { mostReadAuthors: [{ name: 'Hugh Howey', bookCount: 1 }] }],
    ['Books per year', { booksPerYear: [{ year: 2026, count: 1 }] }],
  ])('shows only %s when the other sections are empty', async (heading, sections) => {
    const body = await openPage({ summary: { ...NOTHING, ...sections }, cacheControl: 'max-age=43200' });

    expect(headings(body)).toEqual([heading]);
    expect(body).not.toMatch(/unavailable|No books/);
  });

  it('shows a favorite without a cover or author by its name, and one book as one', async () => {
    const summary = { ...NOTHING, favorites: [{ ...favorite, authors: [] }] };
    const body = await openPage({ summary, cacheControl: 'max-age=43200' });

    expect(body).not.toContain('<img');
    expect(body).toMatch(/class="cover placeholder[^>]*><span[^>]*>Silo</);
    expect(body).toMatch(/1 book finished/);
    expect(body).not.toContain('Hugh Howey');
  });

  it.each<[string, Partial<ReadingSummary>]>([
    ['Series', { mostReadSeries: [{ name: 'Silo', bookCount: 1 }] }],
    ['Authors', { mostReadAuthors: [{ name: 'Hugh Howey', bookCount: 1 }] }],
  ])('shows only the %s ranking when the other is empty, and one book as one', async (subheading, ranking) => {
    const body = await openPage({ summary: { ...NOTHING, ...ranking }, cacheControl: 'max-age=43200' });

    expect([...body.matchAll(/<h3[^>]*>([^<]*)/g)].map(([, text]) => text)).toEqual([subheading]);
    expect(body.match(/<ol/g)).toHaveLength(1);
    expect(body).toMatch(/1 book</);
  });

  it('says there are no books yet, not that Jelu is unavailable, when every section is empty', async () => {
    const body = await openPage({ summary: NOTHING, cacheControl: 'max-age=43200' });

    expect(body).toContain('Reading</h1>');
    expect(body).toContain('No books');
    expect(body).not.toContain('unavailable');
    expect(headings(body)).toEqual([]);
    expect(setHeaders).toHaveBeenCalledWith({ 'cache-control': 'max-age=43200' });
  });
});
