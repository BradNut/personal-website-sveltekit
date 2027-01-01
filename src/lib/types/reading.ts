/** A Series a book belongs to, and its place in it when Jelu has one (2.5 and 0 are possible). */
export interface BookSeries {
  name: string;
  number: number | null;
}

/** What the site shows of any book in Jelu. */
export interface Book {
  /** Jelu's id for the owner's copy; reading events refer to it. */
  id: string;
  title: string;
  authors: string[];
  series: BookSeries[];
  /** Same-origin path to the proxied cover, or `null` when Jelu has none. */
  cover: string | null;
  /** The book's Open Library page, or `null` without an ISBN. */
  url: string | null;
}

export interface CurrentlyReadingBook extends Book {
  /** Progress from 1 to 100, or `null` when none is recorded. */
  percentRead: number | null;
}

/** An entry of the favorites list: a Series by its name in Jelu, or a Universe by its tag there. */
export type FavoriteEntry =
  | { series: string }
  | {
      universe: string;
      /** Title in Jelu of the book whose cover stands for the Universe. */
      coverBook: string;
    };

/** A favorite Series or Universe with at least one finished book. */
export interface Favorite {
  name: string;
  /** Who wrote most of its finished books: usually one author, several when tied. */
  authors: string[];
  /** Finished books, each counted once. */
  bookCount: number;
  /** Same-origin path to the proxied cover, or `null` when its cover book has none or isn't finished. */
  cover: string | null;
}

/** A Series or author of the most read, and how many finished books it has, each counted once. */
export interface ReadCount {
  name: string;
  bookCount: number;
}

/** How many books were finished in a year; there is none for a year without any. */
export interface YearCount {
  year: number;
  count: number;
}

/** Everything the site shows from Jelu, one field per section. The only reading data that is cached. */
export interface ReadingSummary {
  /** Books in progress, most recently updated first. */
  currentlyReading: CurrentlyReadingBook[];
  /** The last few books finished, latest first. */
  recentlyFinished: Book[];
  /** In the order of the favorites list, without those that match no finished book. */
  favorites: Favorite[];
  /** The Series with the most finished books, most first. */
  mostReadSeries: ReadCount[];
  /** The authors with the most finished books, most first. */
  mostReadAuthors: ReadCount[];
  /** Newest year first. */
  booksPerYear: YearCount[];
}

/** The reading summary as a page gets it, and the cache-control header to send with it. */
export interface ReadingResult {
  /** `null` when reading data is unavailable: Jelu failed or took too long with nothing cached, or it isn't configured. */
  summary: ReadingSummary | null;
  cacheControl: string;
}
