import { error } from '@sveltejs/kit';
import faviconPng from '#lib/assets/images/b_shell_nut_favicon.png';
import SocialImageCard from '#lib/components/social-image-card.svelte';
import { SOCIAL_IMAGE_CACHE_SIZE, SOCIAL_IMAGE_MAX_LENGTHS } from '#lib/constants/social-image.ts';
import { componentToPng } from '#lib/render-image.ts';
import { hasValidOgSignature } from '#lib/server/og-image-url.ts';
import { resolveSiteUrl } from '#lib/shared/site-url.ts';
import { read } from '$app/server';

const height = 630;
const width = 1200;

// Inline the favicon so satori never fetches it over HTTP; satori's SSRF guard rejects localhost URLs.
const faviconDataUri = read(faviconPng)
  .arrayBuffer()
  .then((buffer) => `data:image/png;base64,${Buffer.from(buffer).toString('base64')}`);

/** A text field from the query, cut to its maximum length; spreading splits by code point, so a surrogate pair is never cut in half. */
function readField(params: URLSearchParams, field: keyof typeof SOCIAL_IMAGE_MAX_LENGTHS): string | undefined {
  const value = params.get(field);
  return value === null ? undefined : [...value].slice(0, SOCIAL_IMAGE_MAX_LENGTHS[field]).join('');
}

interface SocialImageText {
  header?: string;
  page?: string;
  content: string;
  url: string;
}

interface RenderedImage {
  png: ArrayBuffer;
  headers: Headers;
}

async function renderImage(text: SocialImageText): Promise<RenderedImage> {
  const response = await componentToPng(
    // biome-ignore lint/suspicious/noExplicitAny: Svelte component type cast for renderer
    SocialImageCard as any,
    { ...text, image: await faviconDataUri, width: `${width}`, height: `${height}` },
    height,
    width,
  );
  return { png: await response.arrayBuffer(), headers: response.headers };
}

/** Images by card, least recently requested first; promises, so simultaneous requests share one render. */
const renderedImages = new Map<string, Promise<RenderedImage>>();

/** @type {import('./$types').RequestHandler} */
export async function GET({ url }) {
  // Checked before anything else, so nobody can have the site render a card of their own
  if (!hasValidOgSignature(url.searchParams)) error(404, 'Not found');

  const text = {
    header: readField(url.searchParams, 'header'),
    page: readField(url.searchParams, 'page'),
    content: readField(url.searchParams, 'content') ?? '',
    url: resolveSiteUrl(url),
  };

  // The card's footer shows the year
  const key = JSON.stringify([text, new Date().getFullYear()]);
  const rendering = renderedImages.get(key) ?? renderImage(text);
  // Removing the key first moves it to the end of the Map
  renderedImages.delete(key);
  renderedImages.set(key, rendering);
  if (renderedImages.size > SOCIAL_IMAGE_CACHE_SIZE) {
    const [leastRecent] = renderedImages.keys();
    renderedImages.delete(leastRecent);
  }

  try {
    const { png, headers } = await rendering;
    return new Response(png, { headers });
  } catch (cause) {
    // Forget the failure so the next request tries again; SvelteKit answers 500 and reports it (`handleError`)
    if (renderedImages.get(key) === rendering) renderedImages.delete(key);
    throw cause;
  }
}
