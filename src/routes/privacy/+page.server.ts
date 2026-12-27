import { buildPageMetaTags } from '#lib/server/page-meta.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url }) => {
  const metaTags = buildPageMetaTags({
    url,
    title: 'Privacy Blog',
    description: 'My thoughts on personal internet privacy.',
    og: {
      header: 'Privacy Blog | bradleyshellnut.com',
      page: 'My thoughts on personal internet privacy.',
    },
    imageAlt: 'Bradley Shellnut Privacy Blog',
  });

  return {
    metaTagsChild: metaTags,
  };
};
