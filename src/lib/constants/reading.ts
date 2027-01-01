import type { FavoriteEntry } from '#lib/types/reading.ts';

export const READING_PATH = '/reading';

/** How many books in progress the home page shows. */
export const HOME_CURRENTLY_READING_COUNT = 3;

/** How long the home page waits for the reading summary before it renders without books (ms). */
export const HOME_READING_MAX_WAIT_MS = 2_000;

/** How many books Recently Finished shows. */
export const RECENTLY_FINISHED_COUNT = 3;

/** How many entries each Most Read ranking shows. */
export const MOST_READ_COUNT = { series: 5, authors: 3 } as const;

/**
 * Bradley's favorite Series and Universes, in the order the Reading page shows them. Every name must match Jelu exactly.
 * How to edit it: `.knowledge-base/runbooks/jelu.md`.
 */
export const FAVORITES: readonly FavoriteEntry[] = [
  { universe: 'Cosmere', coverBook: 'The Way of Kings' },
  { series: 'The Lord of the Rings' },
  { series: 'The Dark Tower' },
  { series: 'Silo' },
  { series: 'Red Rising' },
  { series: 'Robot' },
];

/** Same-origin route that serves Jelu's covers, so the Jelu address is never published. */
export const BOOK_COVERS_PATH = '/api/books/covers';

/** The size covers are laid out at (2:3); Jelu's files vary, so each is fitted inside it, uncropped. */
export const BOOK_COVER_SIZE = { width: 150, height: 225 } as const;

/** A plain image file name: no path, no leading dot and no SVG, which could carry scripts. Anything else never reaches Jelu. */
export const COVER_FILE_PATTERN = /^[\w-][\w.-]*\.(?:avif|gif|jpe?g|png|webp)$/i;

/** The image types covers may be served as. */
export const COVER_CONTENT_TYPE_PATTERN = /^image\/(?:avif|gif|jpeg|png|webp)\b/i;
