import { ARTICLES_PER_PAGE, FAKE_BANDCAMP, FAKE_JELU, FAKE_WALLABAG } from './fake-services/fixture.ts';

/** The date the e2e app server picks seasonal effects by (see SEASON_DATE in .env.schema). */
export const E2E_SEASON_DATE = '2026-12-15';

/**
 * Env for the app server that e2e and Lighthouse runs build and preview. It overrides any shell or CI value, so the
 * app always reads the fake Wallabag's, Bandcamp's and Jelu's fixtures with Redis off. Every other value varlock requires is a
 * fake, non-secret one (as in CI), so a plain local run needs no vault. Fake secrets stay long and distinct: varlock's
 * leak scan flags any response containing a secret's value, so a short one like `x` would match every page.
 */
export const E2E_SERVER_ENV = {
  ENVIRONMENT: 'test',
  BANDCAMP_URL: FAKE_BANDCAMP.url,
  BANDCAMP_USERNAME: FAKE_BANDCAMP.username,
  JELU_URL: FAKE_JELU.url,
  JELU_API_TOKEN: FAKE_JELU.token,
  PUBLIC_SITE_URL: 'https://example.test',
  PUBLIC_URL: 'https://localhost:5173',
  PUBLIC_SENTRY_URL: 'https://sentry.test',
  PUBLIC_UMAMI_URL: 'https://umami.test/script.js',
  PUBLIC_UMAMI_ID: 'test-umami-id',
  REDIS_URI: 'redis://localhost:6379',
  SENTRY_AUTH_TOKEN: 'test-sentry-token',
  SENTRY_BACKEND_URL: 'https://sentry-backend.test',
  WALLABAG_URL: FAKE_WALLABAG.url,
  WALLABAG_CLIENT_ID: 'fake-client-id',
  WALLABAG_CLIENT_SECRET: 'fake-client-secret',
  WALLABAG_USERNAME: 'fake-user',
  WALLABAG_PASSWORD: 'fake-password',
  OG_IMAGE_SECRET: 'fake-og-image-secret-that-is-not-real',
  PAGE_SIZE: `${ARTICLES_PER_PAGE}`,
  USE_REDIS_CACHE: 'false',
  // In the snow's season, so Lighthouse always measures the page with an effect on.
  SEASON_DATE: E2E_SEASON_DATE,
  // Fixed Posts and Notes instead of the real ones (see writing-fixtures.ts).
  WRITING_FIXTURES: 'true',
} as const;
