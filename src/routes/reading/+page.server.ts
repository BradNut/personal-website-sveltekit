import { buildPageMetaTags } from '#lib/server/page-meta.ts';
import { fetchReadingSummary } from '#lib/services/jelu-api.ts';
import type { PageServerLoad } from './$types';

const DESCRIPTION = 'What Bradley Shellnut is reading and recently finished, plus favorite series and most-read authors.';

export const load: PageServerLoad = async ({ url, setHeaders }) => {
  const { summary, cacheControl } = await fetchReadingSummary();
  setHeaders({ 'cache-control': cacheControl });

  return {
    reading: summary,
    metaTagsChild: buildPageMetaTags({
      url,
      title: 'Reading',
      description: DESCRIPTION,
      og: { header: 'Reading | bradleyshellnut.com', page: 'Reading', content: DESCRIPTION },
      imageAlt: 'Bradley Shellnut Reading Page',
    }),
  };
};
