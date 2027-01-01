import type { Handle } from '@sveltejs/kit/hooks';
import { PAGE_DATA_CACHE_CONTROL } from '#lib/constants/cache-control.ts';

/**
 * Keeps page data (the `__data.json` a link click loads) out of browser caches. A page's own max-age would otherwise
 * apply to it too, and after a release the new page code would get data in the shape of the old one and crash. The page
 * itself may stay cached: its HTML, data and scripts all come from one release.
 */
export const handlePageDataCache: Handle = async ({ event, resolve }) => {
  const response = await resolve(event);
  if (event.isDataRequest) response.headers.set('cache-control', PAGE_DATA_CACHE_CONTROL);
  return response;
};
