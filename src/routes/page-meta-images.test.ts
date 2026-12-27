import { describe, expect, it } from 'vitest';
import { hasValidOgSignature } from '#lib/server/og-image-url.ts';

// Loads that only build meta tags; the pages with data of their own go through the same buildPageMetaTags.
const PAGES = {
  '/about': () => import('./about/+page.server.js'),
  '/uses': () => import('./uses/+page.server.js'),
  '/privacy': () => import('./privacy/+page.server.js'),
  '/portfolio': () => import('./portfolio/+page.server.js'),
};

describe('social images in the meta tags', () => {
  it.each(Object.entries(PAGES))('signs the image of %s', async (pathname, importPage) => {
    const load = (await importPage()).load as unknown as (event: object) => Promise<{
      metaTagsChild: { openGraph: { images: { url: string }[] }; twitter: { image: string } };
    }>;
    const url = new URL(pathname, 'http://localhost:5173');
    const { metaTagsChild } = await load({ url, request: new Request(url), route: { id: pathname } });
    const image = metaTagsChild.openGraph.images[0].url;

    expect(hasValidOgSignature(new URL(image).searchParams)).toBe(true);
    expect(metaTagsChild.twitter.image).toBe(image);
  });
});
