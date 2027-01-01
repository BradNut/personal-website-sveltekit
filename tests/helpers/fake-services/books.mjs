// The fake Jelu's books, reading events and covers, shared by `server.mjs` and `fixture.ts`. Shapes and rules follow
// Jelu's REST API: an undated finish leaves `lastReadingEvent` empty, and ratings are only on user books.
import { deflateSync } from 'node:zlib';

/** @typedef {'FINISHED' | 'DROPPED' | 'CURRENTLY_READING'} EventType */
/**
 * One book as written below. `progress` is what Jelu calls `percentRead`; `rating` is the owner's, from 0 to 10;
 * `finished` is an end date, or `null` for a finish without one.
 * @typedef {{
 *   title: string; authors: string[]; series?: [name: string, number?: number][]; tags?: string[]; rating?: number;
 *   isbn13?: string; cover?: false; updated?: string; reading?: true; progress?: number; finished?: string | null; dropped?: string;
 * }} FakeBook
 */

/** The token the fake accepts. */
export const JELU_TOKEN = 'fake-jelu-api-token';

/** Small, so the site has to follow several pages. The real Jelu also lowers a size above its limit without an error. */
const MAX_PAGE_SIZE = 10;

const SANDERSON = 'Brandon Sanderson';
const KING = 'Stephen King';
const TOLKIEN = 'J.R.R. Tolkien';
const ASIMOV = 'Isaac Asimov';
const COSMERE = ['Fantasy', 'Cosmere'];

/** @type {FakeBook[]} */
const books = [
  // In progress, from most to least recently updated; listed out of order and on different pages of results
  {
    title: 'Light Bringer',
    authors: ['Pierce Brown'],
    series: [['Red Rising', 6]],
    isbn13: '9780425285978',
    reading: true,
    progress: 0,
    updated: '2026-11-20',
  },
  // Finished
  {
    title: 'The Way of Kings',
    authors: [SANDERSON],
    series: [['The Stormlight Archive', 1]],
    tags: COSMERE,
    rating: 10,
    finished: '2023-02-11T20:00:00-06:00',
  },
  {
    title: 'Words of Radiance',
    authors: [SANDERSON],
    series: [['The Stormlight Archive', 2]],
    tags: COSMERE,
    rating: 10,
    finished: '2023-05-02T20:00:00-05:00',
  },
  {
    title: 'Mistborn: The Final Empire',
    authors: [SANDERSON],
    series: [['Mistborn', 1]],
    tags: COSMERE,
    rating: 9,
    finished: '2022-08-14T20:00:00-05:00',
  },
  { title: 'Warbreaker', authors: [SANDERSON], tags: COSMERE, rating: 8, finished: null },
  { title: 'Red Rising', authors: ['Pierce Brown'], series: [['Red Rising', 1]], rating: 9, finished: '2024-01-20T20:00:00-06:00' },
  { title: 'Golden Son', authors: ['Pierce Brown'], series: [['Red Rising', 2]], rating: 9, finished: '2024-02-18T20:00:00-06:00' },
  { title: 'Morning Star', authors: ['Pierce Brown'], series: [['Red Rising', 3]], rating: 9, finished: '2024-03-30T20:00:00-05:00' },
  { title: 'The Hobbit', authors: [TOLKIEN], series: [['The Lord of the Rings']], rating: 9, finished: null },
  { title: 'The Fellowship of the Ring', authors: [TOLKIEN], series: [['The Lord of the Rings', 1]], rating: 10, finished: null },
  {
    title: 'The Strength of the Few: A Novel With a Subtitle Long Enough to Wrap',
    authors: ['James Islington', 'A Second Author With a Long Name'],
    series: [['Hierarchy', 2]],
    isbn13: '9781982141219',
    reading: true,
    progress: 42,
    updated: '2026-12-01',
  },
  { title: 'The Two Towers', authors: [TOLKIEN], series: [['The Lord of the Rings', 2]], rating: 10, finished: null },
  { title: 'The Gunslinger', authors: [KING], series: [['The Dark Tower', 1]], rating: 7, finished: '2021-06-01T20:00:00-05:00' },
  { title: 'The Drawing of the Three', authors: [KING], series: [['The Dark Tower', 2]], rating: 9, finished: '2021-07-10T20:00:00-05:00' },
  { title: 'Wool', authors: ['Hugh Howey'], series: [['Silo', 1]], rating: 8, finished: '2025-03-15T20:00:00-05:00' },
  { title: 'Shift', authors: ['Hugh Howey'], series: [['Silo', 2]], finished: '2025-04-12T20:00:00-05:00' },
  // Finished late on December 31 and early on January 1 by Jelu's calendar; in UTC both fall in 2026
  { title: 'Dust', authors: ['Hugh Howey'], series: [['Silo', 3]], finished: '2025-12-31T23:30:00-06:00' },
  { title: 'The Caves of Steel', authors: [ASIMOV], series: [['Robot', 1]], rating: 8, finished: '2026-01-01T00:15:00-06:00' },
  { title: 'The Naked Sun', authors: [ASIMOV], series: [['Robot', 2]], rating: 8, cover: false, finished: '2026-04-05T20:00:00-05:00' },
  { title: 'The Talisman', authors: [KING, 'Peter Straub'], rating: 6, finished: '2026-08-22T20:00:00-05:00' },
  // Neither finished nor in progress
  {
    title: 'An Abandoned Book',
    authors: ['Never Shown'],
    series: [['Red Rising', 9]],
    tags: COSMERE,
    isbn13: '9780000000002',
    progress: 60,
    dropped: '2026-12-10T20:00:00-06:00',
  },
  { title: 'An Unread Book', authors: ['Never Shown'] },
  // In progress, again: the least information Jelu may have, then one below the three the home page shows
  { title: 'A Book Without a Cover', authors: ['Fake Author'], cover: false, reading: true, updated: '2026-11-10' },
  {
    title: 'Edgedancer',
    authors: [SANDERSON],
    series: [['The Stormlight Archive', 2.5]],
    tags: COSMERE,
    isbn13: '9781250166548',
    reading: true,
    progress: 80,
    updated: '2026-10-05',
  },
];

/** @param {string} title */
const slug = (title) => title.toLowerCase().replace(/[^a-z0-9]+/g, '-');

/** @param {number} group @param {number} index */
const uuid = (group, index) => `0000000${group}-0000-4000-8000-${String(index).padStart(12, '0')}`;

/** @param {FakeBook} book @returns {EventType | null} */
function lastReadingEvent({ reading, dropped, finished }) {
  if (reading) return 'CURRENTLY_READING';
  if (dropped) return 'DROPPED';
  return finished ? 'FINISHED' : null;
}

/** Every book as `GET /api/v1/userbooks` returns it. */
export const userBooks = books.map((book, index) => {
  const eventDate = book.dropped ?? book.finished ?? null;
  const updated = book.updated ? `${book.updated}T12:00:00Z` : new Date(eventDate ?? '2020-01-01T00:00:00Z').toISOString();
  return {
    id: uuid(1, index),
    creationDate: '2020-01-01T00:00:00Z',
    modificationDate: updated,
    lastReadingEvent: lastReadingEvent(book),
    lastReadingEventDate: book.reading ? updated : eventDate,
    percentRead: book.finished === undefined ? (book.progress ?? null) : 100,
    userAvgRating: book.rating ?? null,
    book: {
      id: uuid(2, index),
      title: book.title,
      isbn10: null,
      isbn13: book.isbn13 ?? null,
      image: book.cover === false ? null : `${slug(book.title)}-${uuid(2, index)}.png`,
      authors: book.authors.map((name) => ({ name })),
      tags: (book.tags ?? []).map((name) => ({ name })),
      series: (book.series ?? []).map(([name, number]) => ({ name, numberInSeries: number ?? null })),
    },
  };
});

/** @param {FakeBook} book @returns {EventType} */
function eventTypeOf({ reading, dropped }) {
  if (reading) return 'CURRENTLY_READING';
  return dropped ? 'DROPPED' : 'FINISHED';
}

/** Every reading event as `GET /api/v1/reading-events/me` returns it; its user book has no rating or last event. */
export const readingEvents = books.flatMap((book, index) => {
  const { reading, dropped, finished } = book;
  if (!reading && !dropped && finished === undefined) return [];
  const { lastReadingEvent: _event, lastReadingEventDate: _date, userAvgRating: _rating, ...userBook } = userBooks[index];
  const { creationDate, modificationDate } = userBook;
  return [
    {
      id: uuid(3, index),
      creationDate,
      modificationDate,
      eventType: eventTypeOf(book),
      startDate: null,
      endDate: dropped ?? finished ?? null,
      userBook,
    },
  ];
});

/**
 * One page of `items`, in Jelu's shape.
 * @template T
 * @param {T[]} items
 * @param {URLSearchParams} searchParams
 */
export function jeluPage(items, searchParams) {
  const size = Math.min(Number(searchParams.get('size')) || 20, MAX_PAGE_SIZE);
  const number = Number(searchParams.get('page')) || 0;
  const totalPages = Math.ceil(items.length / size);
  const content = items.slice(number * size, (number + 1) * size);
  return { content, number, size, totalPages, totalElements: items.length, last: number >= totalPages - 1 };
}

/** @param {string} type @param {Buffer} data */
function pngChunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  let crc = ~0;
  for (const byte of body) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  const chunk = Buffer.alloc(body.length + 8);
  chunk.writeUInt32BE(data.length, 0);
  body.copy(chunk, 4);
  chunk.writeUInt32BE(~crc >>> 0, body.length + 4);
  return chunk;
}

const COVER_WIDTH = 300;
const COVER_HEIGHT = 450;

/**
 * A plain colored cover for a file name one of the books uses, or `null` for any other name.
 * @param {string} file
 */
export function coverImage(file) {
  const index = userBooks.findIndex(({ book }) => book.image === file);
  if (index < 0) return null;

  const header = Buffer.alloc(13);
  header.writeUInt32BE(COVER_WIDTH, 0);
  header.writeUInt32BE(COVER_HEIGHT, 4);
  header.set([8, 2], 8); // 8 bits per channel, RGB
  const color = [60 + ((index * 53) % 120), 60 + ((index * 97) % 120), 60 + ((index * 29) % 120)];
  const row = Buffer.from([0, ...Array.from({ length: COVER_WIDTH }, () => color).flat()]);
  const pixels = deflateSync(Buffer.concat(Array.from({ length: COVER_HEIGHT }, () => row)));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', header),
    pngChunk('IDAT', pixels),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}
