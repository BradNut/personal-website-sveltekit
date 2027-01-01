import { describe, expect, it } from 'vitest';
import { handlePageDataCache } from './page-data-cache.ts';

type HandleInput = Parameters<typeof handlePageDataCache>[0];

async function cacheControlOf({ isDataRequest }: { isDataRequest: boolean }) {
  const response = await handlePageDataCache({
    event: { isDataRequest } as HandleInput['event'],
    resolve: async () => new Response('{}', { headers: { 'cache-control': 'max-age=43200' } }),
  });
  return response.headers.get('cache-control');
}

describe('handlePageDataCache', () => {
  it('keeps page data out of browser caches, whatever the page sets for itself', async () => {
    expect(await cacheControlOf({ isDataRequest: true })).toBe('private, no-store');
  });

  it('leaves the header of any other response alone', async () => {
    expect(await cacheControlOf({ isDataRequest: false })).toBe('max-age=43200');
  });
});
