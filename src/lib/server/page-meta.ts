import type { MetaTagsProps } from 'svelte-meta-tags';
import { type OgImageFields, resolveOgImageUrl } from '#lib/server/og-image-url.ts';
import { resolveCurrentPageUrl } from '#lib/shared/site-url.ts';

const SITE_NAME = 'Bradley Shellnut Personal Website';
const OG_IMAGE_WIDTH = 1200;
const OG_IMAGE_HEIGHT = 630;

type PageMetaInput = {
  url: URL;
  title: string;
  description: string;
  og: OgImageFields;
  imageAlt: string;
  twitterDescription?: string;
  /** Set for a page that is one published piece; every other page is a plain website page. */
  article?: { publishedTime: string; modifiedTime?: string };
};

export function buildPageMetaTags({ url, title, description, og, imageAlt, twitterDescription, article }: PageMetaInput): MetaTagsProps {
  const currentPageUrl = resolveCurrentPageUrl(url);
  const ogImageUrl = resolveOgImageUrl(url, og);

  return Object.freeze({
    title,
    description,
    openGraph: {
      title,
      description,
      url: currentPageUrl,
      siteName: SITE_NAME,
      ...(article ? { type: 'article', article } : { type: 'website' }),
      locale: 'en_US',
      images: [
        {
          url: ogImageUrl,
          alt: imageAlt,
          width: OG_IMAGE_WIDTH,
          height: OG_IMAGE_HEIGHT,
        },
      ],
    },
    twitter: {
      title,
      description: twitterDescription ?? description,
      card: 'summary_large_image',
      image: ogImageUrl,
      imageAlt,
    },
    url: currentPageUrl,
  });
}
