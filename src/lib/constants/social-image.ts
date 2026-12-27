/**
 * The most characters of each text field a social image shows; anything longer is cut before rendering, because
 * rendering blocks the server for longer the more text it gets. The longest texts the site generates are a 39-character
 * header, a 41-character page and a 161-character content (a Note's opening text, see `describeFrom` in
 * `lib/server/writing/collection.ts`). The rest is room for longer Post titles and descriptions.
 */
export const SOCIAL_IMAGE_MAX_LENGTHS = { header: 60, page: 100, content: 200 } as const;

/** How many rendered social images the server keeps in memory: room for every page's image, at tens of kilobytes each. */
export const SOCIAL_IMAGE_CACHE_SIZE = 100;
