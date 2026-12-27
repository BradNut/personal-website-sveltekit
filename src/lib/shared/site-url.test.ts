import { describe, expect, it } from 'vitest';

import { resolveCurrentPageUrl, resolveSitemapUrl, resolveSiteUrl } from './site-url.js';

describe('site URL resolution', () => {
  it('uses configured public site URL for prerender origins', () => {
    const resolved = resolveSiteUrl(new URL('http://prerender.internal/articles'), {
      publicSiteUrl: 'https://bradleyshellnut.com',
    });

    expect(resolved).toBe('https://bradleyshellnut.com/');
  });

  it('uses localhost request origin outside prerender', () => {
    const resolved = resolveSiteUrl(new URL('http://localhost:5173/about'), {
      publicSiteUrl: 'https://bradleyshellnut.com',
    });

    expect(resolved).toBe('http://localhost:5173/');
  });

  it('resolves current page URLs against the request origin', () => {
    const resolved = resolveCurrentPageUrl(new URL('http://localhost:5173/articles/2'));

    expect(resolved).toBe('http://localhost:5173/articles/2');
  });

  it('resolves current page URLs against the public site URL for prerender origins', () => {
    const resolved = resolveCurrentPageUrl(new URL('http://prerender.internal/articles/2'), {
      publicSiteUrl: 'https://bradleyshellnut.com',
    });

    expect(resolved).toBe('https://bradleyshellnut.com/articles/2');
  });

  it('resolves sitemap URLs against the configured public site URL', () => {
    const resolved = resolveSitemapUrl('/articles/2', {
      publicSiteUrl: 'https://bradleyshellnut.com',
    });

    expect(resolved).toBe('https://bradleyshellnut.com/articles/2');
  });
});
