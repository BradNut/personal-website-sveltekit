/** The fields used from Jelu's REST API. */

/** One page of a Spring `Page`. */
export interface JeluPage<T> {
  content: T[];
  totalPages: number;
}

export interface JeluBook {
  title: string;
  isbn10?: string | null;
  isbn13?: string | null;
  /** Cover file name under Jelu's `/files/`. */
  image?: string | null;
  authors?: { name: string }[] | null;
  series?: { name: string; numberInSeries?: number | null }[] | null;
  tags?: { name: string }[] | null;
}

export type JeluReadingEventType = 'FINISHED' | 'DROPPED' | 'CURRENTLY_READING';

/** An item of `GET /api/v1/userbooks`: the owner's copy of a book. */
export interface JeluUserBook {
  id: string;
  modificationDate: string;
  lastReadingEvent?: JeluReadingEventType | null;
  /** 0 when a book is started, 100 when it is finished. */
  percentRead?: number | null;
  /** The owner's average rating from 0 to 10, or `null` when unrated. Private: only used to break ties. */
  userAvgRating?: number | null;
  book: JeluBook;
}

/** An item of `GET /api/v1/reading-events/me`. Its user book has no `lastReadingEvent` or rating; the one from the list does. */
export interface JeluReadingEvent {
  /** ISO 8601 with an offset, so it starts with the calendar date Jelu shows. `null` when no date was entered. */
  endDate?: string | null;
  /** When the event was last changed. Finishing a book in progress changes its event, whose `creationDate` is the start. */
  modificationDate: string;
  userBook: Pick<JeluUserBook, 'id' | 'book'>;
}
