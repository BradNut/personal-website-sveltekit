import { buildPageMetaTags } from '#lib/server/page-meta.ts';
import { fetchReadingSummary } from '#lib/services/jelu-api.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url, setHeaders }) => {
  const { summary, cacheControl } = await fetchReadingSummary();
  setHeaders({ 'cache-control': cacheControl });

  return {
    reading: summary,
    metaTagsChild: buildPageMetaTags({
      url,
      title: 'Reading',
      description: 'Books Bradley Shellnut is reading.',
      og: { header: 'Reading | bradleyshellnut.com', page: 'Reading', content: 'Books Bradley Shellnut is reading.' },
      imageAlt: 'Bradley Shellnut Reading Page',
    }),
  };
};
