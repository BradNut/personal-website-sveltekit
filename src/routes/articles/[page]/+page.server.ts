import { buildPageMetaTags } from '#lib/server/page-meta.ts';
import { fetchArticles } from '#lib/services/articles-api.ts';
import { articlesPageCacheControl } from '#lib/shared/articles-cache-control.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, setHeaders, url, parent }) => {
  const { page } = params;
  // The articles layout's own articles result (it currently fetches page 1 for shared metadata)
  const { cacheControl: layoutCacheControl } = await parent();

  const { articles, currentPage, cacheControl } = await fetchArticles({ page });

  // The parsed page number, not the URL's text: the social image is signed, so it must only show the site's own words
  const metaTags = buildPageMetaTags({
    url,
    title: 'Favorite Articles',
    description: 'My favorite articles',
    og: {
      header: `Articles Page ${currentPage} | bradleyshellnut.com`,
      page: 'My favorite articles',
    },
    imageAlt: `Bradley Shellnut Articles Page ${currentPage}`,
  });

  setHeaders({
    'cache-control': articlesPageCacheControl(layoutCacheControl, cacheControl),
  });

  return {
    articles,
    currentPage,
    metaTagsChild: metaTags,
  };
};
