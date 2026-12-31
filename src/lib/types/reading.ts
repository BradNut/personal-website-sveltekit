/** A Series a book belongs to, and its place in it when Jelu has one (2.5 and 0 are possible). */
export type BookSeries = { name: string; number: number | null };

/** What the site shows of any book in Jelu. */
export type Book = {
  /** Jelu's id for the owner's copy; reading events refer to it. */
  id: string;
  title: string;
  authors: string[];
  series: BookSeries[];
  /** Same-origin path to the proxied cover, or `null` when Jelu has none. */
  cover: string | null;
  /** The book's Open Library page, or `null` without an ISBN. */
  url: string | null;
};

export type CurrentlyReadingBook = Book & {
  /** Progress from 1 to 100, or `null` when none is recorded. */
  percentRead: number | null;
};

/** How many books were finished in a year; there is none for a year without any. */
export type YearCount = { year: number; count: number };

/** Everything the site shows from Jelu, one field per section. The only reading data that is cached. */
export type ReadingSummary = {
  /** Books in progress, most recently updated first. */
  currentlyReading: CurrentlyReadingBook[];
  /** The last few books finished, latest first. */
  recentlyFinished: Book[];
  /** Newest year first. */
  booksPerYear: YearCount[];
};
