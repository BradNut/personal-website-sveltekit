import { describe, expect, it } from 'vitest';

import { hasValidOgSignature, resolveOgImageUrl } from './og-image-url.js';

const SECRET = 'a-fake-secret-for-the-signing-tests';
const PAGE_URL = new URL('http://localhost:5173/about');
const CARD = { header: 'About | bradleyshellnut.com', page: 'Hey there!', content: 'Full stack & more' };

function signedParams(card: Parameters<typeof resolveOgImageUrl>[1] = CARD) {
  return new URL(resolveOgImageUrl(PAGE_URL, card, { secret: SECRET })).searchParams;
}

describe('resolveOgImageUrl', () => {
  it('points at the endpoint on the page origin with every field', () => {
    const url = new URL(resolveOgImageUrl(PAGE_URL, CARD, { secret: SECRET }));

    expect(url.origin + url.pathname).toBe('http://localhost:5173/og');
    expect(Object.fromEntries(url.searchParams)).toMatchObject(CARD);
  });

  it('uses the public site URL for prerender origins', () => {
    const url = resolveOgImageUrl(new URL('http://prerender.internal/about'), CARD, {
      secret: SECRET,
      publicSiteUrl: 'https://bradleyshellnut.com',
    });

    expect(url.startsWith('https://bradleyshellnut.com/og?')).toBe(true);
  });

  it('never contains the secret', () => {
    expect(resolveOgImageUrl(PAGE_URL, CARD, { secret: SECRET })).not.toContain(SECRET);
  });
});

describe('hasValidOgSignature', () => {
  it.each([
    ['every field', CARD],
    ['no content', { header: 'Header', page: 'Page' }],
    ['an empty content', { header: 'Header', page: 'Page', content: '' }],
    ['text outside ASCII', { header: 'Café 🐢', page: 'x² + "y" & <z>', content: 'a+b=c%20\nd' }],
    ['a lone surrogate, which URLs replace', { header: 'Header', page: 'broken \ud83d' }],
  ])('accepts a generated URL with %s', (_, card) => {
    expect(hasValidOgSignature(signedParams(card), SECRET)).toBe(true);
  });

  it('matches a signature computed outside this module', () => {
    // printf '["Header","Page",null]' | openssl dgst -sha256 -hmac "$SECRET" -binary | basenc --base64url | tr -d =
    const params = new URLSearchParams({ header: 'Header', page: 'Page', signature: 'TH3PMTTVfo4nwswpmohIzCOlwXOnTZ4NRBTE5R4hPJg' });

    expect(hasValidOgSignature(params, SECRET)).toBe(true);
  });

  it('rejects a request without a signature', () => {
    const params = signedParams();
    params.delete('signature');

    expect(hasValidOgSignature(params, SECRET)).toBe(false);
  });

  it.each(['header', 'page', 'content'])('rejects a changed, emptied or removed %s', (field) => {
    const changed = signedParams();
    changed.set(field, 'Something official');
    const emptied = signedParams();
    emptied.set(field, '');
    const removed = signedParams();
    removed.delete(field);

    expect(hasValidOgSignature(changed, SECRET)).toBe(false);
    expect(hasValidOgSignature(emptied, SECRET)).toBe(false);
    expect(hasValidOgSignature(removed, SECRET)).toBe(false);
  });

  it('rejects text moved from one field to another', () => {
    const params = signedParams({ header: 'ab', page: 'c' });
    params.set('header', 'a');
    params.set('page', 'bc');

    expect(hasValidOgSignature(params, SECRET)).toBe(false);
  });

  it('rejects a URL signed with another secret', () => {
    expect(hasValidOgSignature(signedParams(), 'another-fake-secret-for-these-tests')).toBe(false);
  });

  it.each([
    ['empty', ''],
    ['too short', 'abc'],
    ['the right length', 'A'.repeat(43)],
    ['multi-byte text of the right length', 'é'.repeat(43)],
  ])('rejects a made-up signature that is %s', (_, signature) => {
    const params = signedParams();
    params.set('signature', signature);

    expect(hasValidOgSignature(params, SECRET)).toBe(false);
  });
});
