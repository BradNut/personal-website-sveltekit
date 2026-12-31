import { albums, BANDCAMP_USERNAME } from './albums.mjs';
import { JELU_TOKEN, userBooks } from './books.mjs';
import { entries, entriesTagged } from './entries.mjs';

/** Articles per page in e2e runs; the Playwright web server pins `PAGE_SIZE` to this. */
export const ARTICLES_PER_PAGE = 10;

/** The tag the site asks Wallabag for (`tags=programming` in `fetchArticles`). */
const REQUESTED_TAG = 'programming';

const returnedEntries = entriesTagged(REQUESTED_TAG);
const port = 4183;

/** The fake Wallabag the e2e app server reads articles from (see `server.mjs` and `entries.json`). */
export const FAKE_WALLABAG = {
  port,
  url: `http://127.0.0.1:${port}`,
  /** Pages of entries the fake returns for the requested tag at `ARTICLES_PER_PAGE`. */
  publishedPages: Math.ceil(returnedEntries.length / ARTICLES_PER_PAGE),
  /** Titles of entries in `entries.json` the fake does not return for the requested tag; none may be published. */
  unpublishedTitles: entries.filter((entry) => !returnedEntries.includes(entry)).map((entry) => entry.title),
} as const;

/** The fake Bandcamp collection the e2e app server scrapes, served by the same server as the fake Wallabag. */
export const FAKE_BANDCAMP = {
  url: FAKE_WALLABAG.url,
  username: BANDCAMP_USERNAME,
  /** The albums the home page shows: the first six of the collection. */
  shownAlbums: albums.slice(0, 6),
} as const;

/** The fake Jelu the e2e app server reads books from (see `books.mjs`), served by the same server as the fake Wallabag. */
export const FAKE_JELU = {
  /** Not `FAKE_WALLABAG.url`: `JELU_URL` is a secret, and Lighthouse pages name that address for the analytics stubs. */
  url: `http://localhost:${port}`,
  token: JELU_TOKEN,
  userBooks,
} as const;
