import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SENTRY_DATA_COLLECTION } from '#lib/constants/sentry-data-collection.ts';

const { captureExceptionMock, initMock, sentryHandleMock } = vi.hoisted(() => ({
  captureExceptionMock: vi.fn(),
  initMock: vi.fn(),
  sentryHandleMock: vi.fn(() => vi.fn()),
}));

vi.mock('@sentry/sveltekit', () => ({
  init: initMock,
  captureException: captureExceptionMock,
  sentryHandle: sentryHandleMock,
}));

vi.mock('varlock/env', () => ({
  initVarlockEnv: vi.fn(),
  ENV: {
    PUBLIC_SITE_VERSION: 'test-version',
    PUBLIC_SENTRY_URL: 'https://example.com/client-dsn',
    SENTRY_BACKEND_URL: 'https://example.com/server-dsn',
  },
}));

vi.mock('$app/env', () => ({
  dev: false,
}));

// Sentry starts on import, so read each file's options before the mocks are cleared for the tests
const client = await import('./hooks.client');
const clientOptions = initMock.mock.lastCall?.[0];
initMock.mockClear();
const server = await import('./hooks.server');
const serverOptions = initMock.mock.lastCall?.[0];

type ErrorInput = Parameters<typeof client.handleError>[0] & Parameters<typeof server.handleError>[0];

const errorInput = (input: { kind: string; error: unknown }) =>
  ({ ...input, event: { url: new URL('https://example.com'), route: { id: '/' } } }) as ErrorInput;

beforeEach(() => {
  vi.clearAllMocks();
});

describe.each([
  { side: 'client', handleError: client.handleError, options: clientOptions },
  { side: 'server', handleError: server.handleError, options: serverOptions },
])('$side hooks', ({ handleError, options }) => {
  it('start Sentry with the shared data collection options', () => {
    expect(options).toMatchObject({ dataCollection: SENTRY_DATA_COLLECTION });
  });

  it('report an unexpected error with its route, status and error ID', async () => {
    const error = new Error('boom');

    const result = (await handleError(errorInput({ kind: 'unknown', error }))) as { message: string; errorId?: string };

    expect(captureExceptionMock).toHaveBeenCalledExactlyOnceWith(error, {
      extra: { route: '/', errorId: result.errorId, status: 500 },
    });
    expect(result).toEqual({ message: 'Whoops!', errorId: expect.any(String) });
  });

  it('do not report framework 4xx errors such as missing routes', async () => {
    const result = await handleError(errorInput({ kind: 'framework', error: { status: 404, message: 'Not Found' } }));

    expect(captureExceptionMock).not.toHaveBeenCalled();
    expect(result).toEqual({ message: 'Whoops!' });
  });
});
