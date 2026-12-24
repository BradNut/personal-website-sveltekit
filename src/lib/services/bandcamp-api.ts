import { ENV } from 'varlock/env';
import { NO_CACHE } from '#lib/constants/cache-control.ts';
import { REDIS_PREFIXES } from '#lib/server/redis.ts';
import { createResponseCache } from '#lib/server/response-cache.ts';
import type { Album } from '#lib/types/album.ts';
import { retryWithBackoff } from '#lib/util/retry.ts';
import { parseCollectionPage } from './bandcamp-collection.ts';

const CACHE_KEY = 'albums';
const albumsCache = createResponseCache<Album[]>({ prefix: REDIS_PREFIXES.BANDCAMP_ALBUMS, ttlSeconds: 43200 }); // 12 hours

export type AlbumsResult = {
  albums: Album[];
  cacheControl: string;
};

/** How long one request for the collection page may take before it counts as failed (ms). */
const COLLECTION_TIMEOUT_MS = 10_000;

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
