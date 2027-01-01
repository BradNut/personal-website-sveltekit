import { createHash } from 'node:crypto';
import { ENV } from 'varlock/env';
import { BOOK_COVER_MAX_AGE, NO_CACHE, READING_CACHE_TTL_SECONDS } from '#lib/constants/cache-control.ts';
import {
  BOOK_COVERS_PATH,
  COVER_CONTENT_TYPE_PATTERN,
  COVER_FILE_PATTERN,
  FAVORITES,
  MOST_READ_COUNT,
  RECENTLY_FINISHED_COUNT,
} from '#lib/constants/reading.ts';
import { REDIS_PREFIXES } from '#lib/server/redis.ts';
import { createResponseCache } from '#lib/server/response-cache.ts';
import { createSharedRequest } from '#lib/server/shared-request.ts';
import type { JeluBook, JeluPage, JeluReadingEvent, JeluUserBook } from '#lib/types/jelu.ts';
import type { Book, CurrentlyReadingBook, Favorite, FavoriteEntry, ReadCount, ReadingResult, ReadingSummary, YearCount } from '#lib/types/reading.ts';
import { retryWithBackoff } from '#lib/util/retry.ts';

/** Change this whenever `ReadingSummary` changes shape, so a new release never reads a summary cached by the old one. */
const SUMMARY_VERSION = 4;
/** Includes a hash of the favorites list, so an edited list shows as soon as it is released. */
const CACHE_KEY = `summary-${SUMMARY_VERSION}-${createHash('sha256').update(JSON.stringify(FAVORITES)).digest('hex').slice(0, 12)}`;
const summaryCache = createResponseCache<ReadingSummary>({ prefix: REDIS_PREFIXES.READING, ttlSeconds: READING_CACHE_TTL_SECONDS });

/** How long building the summary may wait on Jelu in total, all pages, attempts and backoff together (ms). */
const SUMMARY_TIMEOUT_MS = 10_000;
const COVER_TIMEOUT_MS = 10_000;

/** Jelu lowers a size above its limit without saying so, so the page count always comes from its answer. */
const PAGE_SIZE = 200;
/** Upper bound on pages per list, so a misreported page count can't loop indefinitely. */
const MAX_PAGES = 50;

class JeluHttpError extends Error {
  constructor(readonly status: number) {
    super(`Jelu request failed: ${status}`);
    this.name = 'JeluHttpError';
  }
}

/** A 4xx (rejected token, missing scope) won't change on retry. */
function isRetryable(error: unknown): boolean {
  return !(error instanceof JeluHttpError && error.status < 500);
}

async function fetchPage<T>(path: string, filters: Record<string, string>, page: number, signal: AbortSignal): Promise<JeluPage<T>> {
  const url = new URL(path, ENV.JELU_URL);
  // Sorted by id, which never changes, so an edit in Jelu can't move a book between pages mid-request
  url.search = new URLSearchParams({ ...filters, page: `${page}`, size: `${PAGE_SIZE}`, sort: 'id,asc' }).toString();

  return retryWithBackoff(
    async () => {
      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${ENV.JELU_API_TOKEN}`, Accept: 'application/json' },
        signal,
      });
      if (!response.ok) throw new JeluHttpError(response.status);

      const body: Partial<JeluPage<T>> = await response.json();
      if (!Array.isArray(body.content)) throw new Error('Jelu answered without a page of results');
      return { content: body.content, totalPages: Number(body.totalPages) || 1 };
    },
    3,
    500,
    { shouldRetry: isRetryable, signal },
  );
}

/** Every item of a paged Jelu list that matches `filters`. */
async function fetchAll<T>(path: string, filters: Record<string, string>, signal: AbortSignal): Promise<T[]> {
  const first = await fetchPage<T>(path, filters, 0, signal);
  const pages = Math.min(first.totalPages, MAX_PAGES);
  const rest = await Promise.all(Array.from({ length: pages - 1 }, (_, index) => fetchPage<T>(path, filters, index + 1, signal)));
  return [first, ...rest].flatMap(({ content }) => content);
}

function coverPath(image: JeluBook['image']): string | null {
  return image && COVER_FILE_PATTERN.test(image) ? `${BOOK_COVERS_PATH}/${image}` : null;
}

function toBook({ id, book }: JeluReadingEvent['userBook']): Book {
  const isbn = book.isbn13 || book.isbn10;
  return {
    id,
    title: book.title,
    authors: (book.authors ?? []).map(({ name }) => name),
    series: (book.series ?? []).map(({ name, numberInSeries }) => ({ name, number: numberInSeries ?? null })),
    cover: coverPath(book.image),
    url: isbn ? `https://openlibrary.org/isbn/${encodeURIComponent(isbn)}` : null,
  };
}

function byMostRecentlyUpdated(a: JeluUserBook, b: JeluUserBook): number {
  return Date.parse(b.modificationDate) - Date.parse(a.modificationDate);
}

function currentlyReading(userBooks: JeluUserBook[], finishes: JeluReadingEvent[]): CurrentlyReadingBook[] {
  // Jelu doesn't update `lastReadingEvent` for a finish without a date, so such a book would look in progress forever
  const finishedUndated = new Set(finishes.filter(({ endDate }) => !endDate).map(({ userBook }) => userBook.id));
  return userBooks
    .filter(({ id, lastReadingEvent }) => lastReadingEvent === 'CURRENTLY_READING' && !finishedUndated.has(id))
    .sort(byMostRecentlyUpdated)
    .map((userBook) => {
      const percentRead = Math.min(userBook.percentRead ?? 0, 100);
      return { ...toBook(userBook), percentRead: percentRead > 0 ? percentRead : null };
    });
}

type FinishedBook = JeluReadingEvent['userBook'];

/** The books of `finishes`, each once and in the order they first appear. */
function finishedBooks(finishes: JeluReadingEvent[]): FinishedBook[] {
  // A map keeps the first place it saw a book in, so one finished twice is listed once
  return [...new Map(finishes.map(({ userBook }) => [userBook.id, userBook])).values()];
}

type DatedFinish = JeluReadingEvent & { endDate: string };

/** The calendar date Jelu shows. Read from the text: a `Date` would move a late finish into this server's time zone. */
const calendarDate = ({ endDate }: DatedFinish) => endDate.slice(0, 10);

/** Latest date first. Jelu sets every date to noon, so ties on a date go to the finish recorded last, then by title. */
function byLatestFinish(a: DatedFinish, b: DatedFinish): number {
  return (
    calendarDate(b).localeCompare(calendarDate(a)) ||
    Date.parse(b.modificationDate) - Date.parse(a.modificationDate) ||
    a.userBook.book.title.localeCompare(b.userBook.book.title)
  );
}

/** Finishes with a date, latest first. */
function datedFinishes(finishes: JeluReadingEvent[]): DatedFinish[] {
  return finishes.filter((finish): finish is DatedFinish => Boolean(finish.endDate)).sort(byLatestFinish);
}

function recentlyFinished(finishes: DatedFinish[]): Book[] {
  // Latest finish first, so a book finished twice is listed at its latest
  return finishedBooks(finishes).slice(0, RECENTLY_FINISHED_COUNT).map(toBook);
}

function matchesFavorite(entry: FavoriteEntry, { book }: FinishedBook): boolean {
  return 'series' in entry
    ? (book.series ?? []).some(({ name }) => name === entry.series)
    : (book.tags ?? []).some(({ name }) => name === entry.universe);
}

/** The lowest-numbered book of a Series. Unnumbered books come last, and ties go by title. */
function firstInSeries(series: string, books: FinishedBook[]): FinishedBook | undefined {
  const numberOf = ({ book }: FinishedBook) => book.series?.find(({ name }) => name === series)?.numberInSeries ?? Number.MAX_VALUE;
  return books.toSorted((a, b) => numberOf(a) - numberOf(b) || a.book.title.localeCompare(b.book.title))[0];
}

/** Whoever wrote the most of `books`, or everyone tied for that. */
function mainAuthors(books: FinishedBook[]): string[] {
  const counts = new Map<string, number>();
  for (const { name } of books.flatMap(({ book }) => book.authors ?? [])) counts.set(name, (counts.get(name) ?? 0) + 1);
  const most = Math.max(...counts.values());
  return [...counts].filter(([, count]) => count === most).map(([name]) => name);
}

/** The favorites that match a finished book. Logs what doesn't match, at most two lines each time the summary is built. */
function favorites(finished: FinishedBook[]): Favorite[] {
  const unmatched: string[] = [];
  const withoutCoverBook: string[] = [];

  const matched = FAVORITES.flatMap((entry): Favorite[] => {
    const name = 'series' in entry ? entry.series : entry.universe;
    const books = finished.filter((book) => matchesFavorite(entry, book));
    if (books.length === 0) {
      unmatched.push(name);
      return [];
    }

    const coverBook = 'series' in entry ? firstInSeries(entry.series, books) : books.find(({ book }) => book.title === entry.coverBook);
    if (!coverBook && 'coverBook' in entry) withoutCoverBook.push(`${name} (${entry.coverBook})`);
    return [{ name, authors: mainAuthors(books), bookCount: books.length, cover: coverPath(coverBook?.book.image) }];
  });

  if (unmatched.length > 0) console.warn(`Favorites left out, no finished book in Jelu matches: ${unmatched.join(', ')}`);
  if (withoutCoverBook.length > 0) console.warn(`Favorites whose cover book is not among their finished books: ${withoutCoverBook.join(', ')}`);
  return matched;
}

/** The mean of `ratings`, or below every possible rating when there are none. */
function averageRating(ratings: number[]): number {
  return ratings.length > 0 ? ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length : -1;
}

/** The `limit` names with the most `books`. Ties go to the better average rating, unrated names last, then by name. */
function mostRead(books: FinishedBook[], ratings: Map<string, number>, namesOf: (book: JeluBook) => string[], limit: number): ReadCount[] {
  const entries = new Map<string, { bookCount: number; ratings: number[] }>();
  for (const { id, book } of books) {
    const rating = ratings.get(id);
    // A set, so a name Jelu lists twice on one book counts once
    for (const name of new Set(namesOf(book))) {
      const entry = entries.get(name) ?? { bookCount: 0, ratings: [] };
      entry.bookCount += 1;
      if (rating !== undefined) entry.ratings.push(rating);
      entries.set(name, entry);
    }
  }

  return [...entries]
    .map(([name, { bookCount, ratings }]) => ({ name, bookCount, rating: averageRating(ratings) }))
    .sort((a, b) => b.bookCount - a.bookCount || b.rating - a.rating || a.name.localeCompare(b.name))
    .slice(0, limit)
    .map(({ name, bookCount }) => ({ name, bookCount }));
}

function booksPerYear(finishes: DatedFinish[]): YearCount[] {
  const counts = new Map<number, number>();
  for (const finish of finishes) {
    const year = Number(calendarDate(finish).slice(0, 4));
    counts.set(year, (counts.get(year) ?? 0) + 1);
  }
  return [...counts].map(([year, count]) => ({ year, count })).sort((a, b) => b.year - a.year);
}

async function refreshSummary(): Promise<ReadingSummary> {
  const signal = AbortSignal.timeout(SUMMARY_TIMEOUT_MS);
  const [userBooks, finishEvents] = await Promise.all([
    fetchAll<JeluUserBook>('/api/v1/userbooks', {}, signal),
    // Not the plain /reading-events, which returns every user's
    fetchAll<JeluReadingEvent>('/api/v1/reading-events/me', { eventTypes: 'FINISHED' }, signal),
  ]);

  // A dropped book is left out everywhere, even if it was finished before
  const dropped = new Set(userBooks.filter(({ lastReadingEvent }) => lastReadingEvent === 'DROPPED').map(({ id }) => id));
  const finishes = finishEvents.filter(({ userBook }) => !dropped.has(userBook.id));
  const dated = datedFinishes(finishes);
  const finished = finishedBooks(finishes);
  // Reading events carry no ratings
  const ratings = new Map(userBooks.flatMap(({ id, userAvgRating }) => (typeof userAvgRating === 'number' ? [[id, userAvgRating] as const] : [])));

  const summary: ReadingSummary = {
    currentlyReading: currentlyReading(userBooks, finishes),
    recentlyFinished: recentlyFinished(dated),
    favorites: favorites(finished),
    mostReadSeries: mostRead(finished, ratings, ({ series }) => (series ?? []).map(({ name }) => name), MOST_READ_COUNT.series),
    mostReadAuthors: mostRead(finished, ratings, ({ authors }) => (authors ?? []).map(({ name }) => name), MOST_READ_COUNT.authors),
    booksPerYear: booksPerYear(dated),
  };
  await summaryCache.write(CACHE_KEY, summary);
  return summary;
}

const requestSummary = createSharedRequest('Jelu', refreshSummary);

/** Logs only the message: the error may hold on to the request, and with it the token. */
function describeError(error: unknown): string {
  return error instanceof Error ? error.message : 'unknown error';
}

const UNAVAILABLE: ReadingResult = { summary: null, cacheControl: NO_CACHE };

async function loadSummary(): Promise<ReadingResult> {
  // Not set up is a lasting answer, not a failure, so pages stay cacheable
  if (!ENV.JELU_URL || !ENV.JELU_API_TOKEN) return { summary: null, cacheControl: summaryCache.freshCacheControl };

  try {
    const cached = await summaryCache.read(CACHE_KEY);
    if (cached) return { summary: cached.value, cacheControl: cached.cacheControl };

    const summary = await requestSummary();
    return { summary, cacheControl: summary ? summaryCache.freshCacheControl : NO_CACHE };
  } catch (error) {
    console.error('Error fetching the reading summary:', describeError(error));
    return UNAVAILABLE;
  }
}

/**
 * The reading summary, from the cache or from Jelu. Never throws, so a page can always render without it.
 * With `maxWaitMs` the summary counts as unavailable after that long, while the request carries on and fills the cache.
 */
export async function fetchReadingSummary({ maxWaitMs }: { maxWaitMs?: number } = {}): Promise<ReadingResult> {
  const result = loadSummary();
  if (maxWaitMs === undefined) return result;

  let timer: NodeJS.Timeout | undefined;
  const timeUp = new Promise<ReadingResult>((resolve) => {
    timer = setTimeout(() => resolve(UNAVAILABLE), maxWaitMs);
  });
  try {
    return await Promise.race([result, timeUp]);
  } finally {
    clearTimeout(timer);
  }
}

/** A book cover from Jelu, or `null` for an unsafe file name or anything but an image. */
export async function fetchCover(file: string): Promise<Response | null> {
  if (!ENV.JELU_URL || !COVER_FILE_PATTERN.test(file)) return null;

  try {
    // Covers are public in Jelu, so the token stays out of it
    const upstream = await fetch(new URL(`/files/${file}`, ENV.JELU_URL), { signal: AbortSignal.timeout(COVER_TIMEOUT_MS) });
    const contentType = upstream.headers.get('content-type') ?? '';
    // Jelu answers an unknown file with its own HTML page, not a 404
    if (!upstream.ok || !COVER_CONTENT_TYPE_PATTERN.test(contentType)) {
      await upstream.body?.cancel();
      return null;
    }

    return new Response(upstream.body, {
      headers: { 'content-type': contentType, 'cache-control': BOOK_COVER_MAX_AGE, 'x-content-type-options': 'nosniff' },
    });
  } catch (error) {
    console.warn('Error fetching a book cover:', describeError(error));
    return null;
  }
}
