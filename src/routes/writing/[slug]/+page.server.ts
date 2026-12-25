import { error } from '@sveltejs/kit';
import { writing } from '#lib/server/writing/index.ts';
import { buildPageMetaTags } from '#lib/shared/page-meta.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params, url }) => {
  const piece = writing.find(params.slug);
  if (!piece) error(404, 'Not found');

  const { title, description, date, updated } = piece;
  return {
    piece,
    metaTagsChild: buildPageMetaTags({
      url,
      title,
      description,
      og: { header: 'Writing | bradleyshellnut.com', page: title, content: description },
      imageAlt: title,
      article: { publishedTime: date, modifiedTime: updated },
    }),
  };
};
