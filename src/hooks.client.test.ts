import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SENTRY_DATA_COLLECTION } from '#lib/constants/sentry-data-collection.ts';

const { captureExceptionMock, initMock } = vi.hoisted(() => ({
  captureExceptionMock: vi.fn(),
  initMock: vi.fn(),
}));

vi.mock('@sentry/sveltekit', () => ({
  init: initMock,
  captureException: captureExceptionMock,
}));

vi.mock('varlock/env', () => ({
  initVarlockEnv: vi.fn(),
  ENV: {
    PUBLIC_SITE_VERSION: 'test-version',
    PUBLIC_SENTRY_URL: 'https://example.com/client-dsn',
  },
}));

vi.mock('$app/env', () => ({
  dev: false,
}));

import { handleError } from './hooks.client';

// Sentry starts on import, before the mocks are cleared for each test
const initCalls = [...initMock.mock.calls];

beforeEach(() => {
  vi.clearAllMocks();
});

it('starts Sentry with the shared data collection options', () => {
  expect(initCalls).toEqual([[expect.objectContaining({ dataCollection: SENTRY_DATA_COLLECTION })]]);
});

describe('client handleError', () => {
  it('delegates to the shared reporter with the browser-side error-tracking adapter', async () => {
    const error = new Error('boom');
    const event = { url: new URL('https://example.com'), route: { id: '/' } } as Parameters<typeof handleError>[0]['event'];

    const result = (await handleError({ kind: 'unknown', error, event })) as {
      message: string;
      errorId?: string;
    };

    expect(captureExceptionMock).toHaveBeenCalledOnce();
    expect(captureExceptionMock).toHaveBeenCalledWith(error, {
      extra: { route: '/', errorId: result.errorId, status: 500 },
    });
    expect(result).toEqual({ message: 'Whoops!', errorId: expect.any(String) });
  });
});
