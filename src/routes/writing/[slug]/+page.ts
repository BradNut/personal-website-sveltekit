import { content } from 'virtual:writing-content';
import { error } from '@sveltejs/kit';
import type { PageLoad } from './$types';

// Universal, because a component can't be sent from a server load. The server load has already
// answered 404 for an unknown slug or a draft.
export const load: PageLoad = async ({ params, data }) => {
  const importContent = content[params.slug];
  if (!importContent) error(404, 'Not found');
  return { ...data, Content: (await importContent()).default };
};
