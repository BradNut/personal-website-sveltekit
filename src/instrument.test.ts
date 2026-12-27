import { expect, it, vi } from 'vitest';
import { SENTRY_DATA_COLLECTION } from '#lib/constants/sentry-data-collection.ts';

const { initMock } = vi.hoisted(() => ({ initMock: vi.fn() }));

vi.mock('@sentry/node', () => ({ init: initMock }));
vi.mock('varlock/auto-load', () => ({}));
vi.mock('varlock/env', () => ({
  ENV: { ENVIRONMENT: 'production', SITE_VERSION: 'test-version', SENTRY_BACKEND_URL: 'https://example.com/server-dsn' },
}));

it('starts Sentry with the shared data collection options', async () => {
  await import('../instrument.mjs');

  expect(initMock).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ dataCollection: SENTRY_DATA_COLLECTION }));
});
