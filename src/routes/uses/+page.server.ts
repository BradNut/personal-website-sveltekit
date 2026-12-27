import { buildPageMetaTags } from '#lib/server/page-meta.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url }) => {
  const metaTags = buildPageMetaTags({
    url,
    title: '/Uses',
    description: 'What I use!',
    og: { header: 'Uses | bradleyshellnut.com', page: 'What I use!' },
    imageAlt: 'Bradley Shellnut Uses Page',
  });

  return {
    metaTagsChild: metaTags,
  };
};
