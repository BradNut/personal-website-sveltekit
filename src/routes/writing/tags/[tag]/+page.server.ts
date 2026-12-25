import { error } from '@sveltejs/kit';
import { isWritingTag, WRITING_TAGS } from '#lib/constants/writing.ts';
import { groupByKind } from '#lib/server/writing/collection.ts';
import { writing } from '#lib/server/writing/index.ts';
import { buildPageMetaTags } from '#lib/shared/page-meta.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params, url }) => {
  const pieces = writing.withTag(params.tag);
  if (!isWritingTag(params.tag) || pieces.length === 0) error(404, 'Not found');

  const label = WRITING_TAGS[params.tag];
  const description = `Posts and notes about ${label} by Bradley Shellnut.`;
  return {
    label,
    ...groupByKind(pieces),
    metaTagsChild: buildPageMetaTags({
      url,
      title: `Writing about ${label}`,
      description,
      og: { header: 'Writing | bradleyshellnut.com', page: `Writing about ${label}`, content: description },
      imageAlt: `Bradley Shellnut Writing about ${label}`,
    }),
  };
};
