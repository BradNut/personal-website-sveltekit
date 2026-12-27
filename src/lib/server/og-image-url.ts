import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { ENV } from 'varlock/env';
import { resolveSiteUrl } from '#lib/shared/site-url.ts';

/** The text on a social image card. */
export type OgImageFields = {
  header: string;
  page: string;
  content?: string;
};

type OgImageUrlOptions = {
  secret?: string;
  publicSiteUrl?: string;
};

const SIGNATURE_PARAM = 'signature';

/**
 * Production requires OG_IMAGE_SECRET (see .env.schema). Anywhere else an unset one becomes a random key that lasts
 * until the server restarts, so development needs no setup and a misconfigured server never signs with a known value.
 */
const defaultSecret = ENV.OG_IMAGE_SECRET || randomBytes(32).toString('hex');

/** Signs the values a request carries. JSON keeps the fields apart, so text can't move from one to the next. */
function sign(params: URLSearchParams, secret: string) {
  const fields = JSON.stringify([params.get('header'), params.get('page'), params.get('content')]);
  return createHmac('sha256', secret).update(fields).digest('base64url');
}

/** The absolute, signed URL of the social image showing `fields`. */
export function resolveOgImageUrl(url: URL, fields: OgImageFields, { secret = defaultSecret, publicSiteUrl }: OgImageUrlOptions = {}) {
  const ogUrl = new URL('og', resolveSiteUrl(url, { publicSiteUrl }));

  for (const [key, value] of Object.entries(fields)) {
    if (value) {
      ogUrl.searchParams.set(key, value);
    }
  }
  ogUrl.searchParams.set(SIGNATURE_PARAM, sign(ogUrl.searchParams, secret));

  return ogUrl.href;
}

/** Whether a social image request carries the signature `resolveOgImageUrl` gave its fields. */
export function hasValidOgSignature(params: URLSearchParams, secret = defaultSecret) {
  const expected = Buffer.from(sign(params, secret));
  const received = Buffer.from(params.get(SIGNATURE_PARAM) ?? '');

  // timingSafeEqual throws on different lengths; the expected length is public anyway.
  return received.length === expected.length && timingSafeEqual(received, expected);
}
