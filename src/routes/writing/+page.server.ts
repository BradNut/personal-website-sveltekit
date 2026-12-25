import { groupByKind } from '#lib/server/writing/collection.ts';
import { writing } from '#lib/server/writing/index.ts';
import { buildPageMetaTags } from '#lib/shared/page-meta.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url }) => ({
  ...groupByKind(writing.pieces),
  metaTagsChild: buildPageMetaTags({
    url,
    title: 'Writing',
    description: 'Posts and notes by Bradley Shellnut.',
    og: { header: 'Writing | bradleyshellnut.com', page: 'Writing', content: 'Posts and notes by Bradley Shellnut.' },
    imageAlt: 'Bradley Shellnut Writing Page',
  }),
});
