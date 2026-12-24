import { selectAll, selectOne } from 'css-select';
import type { AnyNode, Element } from 'domhandler';
import { getAttributeValue, textContent } from 'domutils';
import { parseDocument } from 'htmlparser2';
import { ENV } from 'varlock/env';
import { NO_CACHE } from '#lib/constants/cache-control.ts';
import { REDIS_PREFIXES } from '#lib/server/redis.ts';
import { createResponseCache } from '#lib/server/response-cache.ts';
import type { Album } from '#lib/types/album.ts';
import { retryWithBackoff } from '#lib/util/retry.ts';

const CACHE_KEY = 'albums';
const albumsCache = createResponseCache<Album[]>({ prefix: REDIS_PREFIXES.BANDCAMP_ALBUMS, ttlSeconds: 43200 }); // 12 hours

export type AlbumsResult = {
  albums: Album[];
  cacheControl: string;
};

/** How long one request for the collection page may take before it counts as failed (ms). */
const COLLECTION_TIMEOUT_MS = 10_000;

/** Where each album field sits inside one `.collection-item-container` on a Bandcamp collection page. */
const ALBUM_SELECTORS = {
  item: '.collection-item-container',
  url: '.collection-title-details > a.item-link',
  artwork: 'div.collection-item-art-container a img',
  title: 'span.item-link-alt > div.collection-item-title',
  artist: 'span.item-link-alt > div.collection-item-artist',
} as const;

/** Reads the albums from a Bandcamp collection page. Missing fields read as empty strings. */
export function parseCollectionPage(html: string): Album[] {
  const document = parseDocument(html);
  const text = (item: Element, selector: string) => {
    const element = selectOne<AnyNode, Element>(selector, item);
    return element ? textContent(element).trim() : '';
  };
  const attribute = (item: Element, selector: string, name: string) => {
    const element = selectOne<AnyNode, Element>(selector, item);
    return (element && getAttributeValue(element, name)) || '';
  };

  return selectAll<AnyNode, Element>(ALBUM_SELECTORS.item, document).map((item) => ({
    url: attribute(item, ALBUM_SELECTORS.url, 'href'),
    artwork: attribute(item, ALBUM_SELECTORS.artwork, 'src'),
    title: text(item, ALBUM_SELECTORS.title),
    artist: text(item, ALBUM_SELECTORS.artist),
  }));
}

async function scrapeAlbums(): Promise<Album[]> {
  const html = await retryWithBackoff(async () => {
    const response = await fetch(new URL(ENV.BANDCAMP_USERNAME, ENV.BANDCAMP_URL), {
      signal: AbortSignal.timeout(COLLECTION_TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`Bandcamp collection request failed: ${response.status} ${response.statusText}`);
    return response.text();
  });

  return parseCollectionPage(html);
}

export async function fetchAlbums(): Promise<AlbumsResult> {
  try {
    const cached = await albumsCache.read(CACHE_KEY);
    if (cached) return { albums: cached.value, cacheControl: cached.cacheControl };

    const albums = await scrapeAlbums();

    if (albums.length === 0) {
      return { albums: [], cacheControl: NO_CACHE };
    }

    await albumsCache.write(CACHE_KEY, albums);

    return { albums, cacheControl: albumsCache.freshCacheControl };
  } catch (error) {
    console.error(error);
    return { albums: [], cacheControl: NO_CACHE };
  }
}
