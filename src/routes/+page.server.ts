import { HOME_CURRENTLY_READING_COUNT, HOME_READING_MAX_WAIT_MS } from '#lib/constants/reading.ts';
import { LATEST_WRITING_COUNT } from '#lib/constants/writing.ts';
import { buildPageMetaTags } from '#lib/server/page-meta.ts';
import { writing } from '#lib/server/writing/index.ts';
import { fetchArticles } from '#lib/services/articles-api.ts';
import { fetchReadingSummary } from '#lib/services/jelu-api.ts';
import { pageCacheControl } from '#lib/shared/page-cache-control.ts';
import type { Album } from '#lib/types/album.ts';
import type { ArticlePageLoad } from '#lib/types/article.ts';
import type { ReadingResult } from '#lib/types/reading.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ fetch, setHeaders, url }) => {
  const metaTags = buildPageMetaTags({
    url,
    title: 'Home',
    description: "My name is Bradley Shellnut and I'm a Full Stack Software Engineer.",
    og: {
      header: 'Home | bradleyshellnut.com',
      page: "Hi I'm Bradley Shellnut.",
      content: "I'm a full stack software engineer currently working on Java Spring, PostgreSQL, and SvelteKit.",
    },
    imageAlt: 'Bradley Shellnut Website Home Page',
    twitterDescription: 'Home page',
  });

  const [albums, articles, reading]: [Album[], ArticlePageLoad, ReadingResult] = await Promise.all([
    fetch('/api/bandcamp/albums').then((response) => response.json()),
    fetchArticles({ page: '1', limit: '3' }),
    fetchReadingSummary({ maxWaitMs: HOME_READING_MAX_WAIT_MS }),
  ]);

  setHeaders({
    'cache-control': pageCacheControl(articles.cacheControl, reading.cacheControl),
  });
  return {
    metaTagsChild: metaTags,
    albums,
    articlesData: articles,
    latestWriting: writing.latest(LATEST_WRITING_COUNT),
    currentlyReading: reading.summary?.currentlyReading.slice(0, HOME_CURRENTLY_READING_COUNT) ?? [],
  };
};
