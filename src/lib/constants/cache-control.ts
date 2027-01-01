/** How long articles stay cached, in seconds (12 hours): the Redis TTL and the page max-age. */
export const ARTICLES_CACHE_TTL_SECONDS = 43200;

/** Cache-control header for pages showing articles when every articles result is cacheable. */
export const ARTICLES_PAGE_MAX_AGE = `max-age=${ARTICLES_CACHE_TTL_SECONDS}`;

/** Cache-control header for the web app manifest (1 day): it changes rarely, and browsers recheck it on launch. */
export const MANIFEST_MAX_AGE = 'max-age=86400';

/** How long the reading summary stays cached, in seconds (12 hours): the Redis TTL and the page max-age. */
export const READING_CACHE_TTL_SECONDS = 43200;

/** Cache-control header for book covers (1 week, as Jelu sends them): a replaced cover keeps its file name, so not longer. */
export const BOOK_COVER_MAX_AGE = 'max-age=604800';

/** Cache-control header for responses that must not be cached. */
export const NO_CACHE = 'no-cache';

/** Cache-control header for page data, which only fits the release that sent it. */
export const PAGE_DATA_CACHE_CONTROL = 'private, no-store';
