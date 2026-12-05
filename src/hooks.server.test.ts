import { beforeEach, describe, expect, it, vi } from 'vitest';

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
    SENTRY_BACKEND_URL: 'https://example.com/server-dsn',
  },
}));

vi.mock('$app/env', () => ({
  dev: false,
}));

import { COLOR_SCHEME_SCRIPT, COLOR_SCHEME_SCRIPT_PLACEHOLDER } from '#lib/shared/color-scheme-script.ts';
import { handleColorSchemeScript, handleError } from './hooks.server';

beforeEach(() => {
  vi.clearAllMocks();
});

describe('server handleError', () => {
  it('delegates to the shared reporter with the server-side error-tracking adapter', async () => {
    const error = new Error('boom');
    const event = { url: new URL('https://example.com') } as Parameters<typeof handleError>[0]['event'];

    const result = (await handleError({ kind: 'unknown', error, event })) as {
      message: string;
      errorId?: string;
    };

    expect(captureExceptionMock).toHaveBeenCalledOnce();
    expect(captureExceptionMock).toHaveBeenCalledWith(error, {
      extra: { event, errorId: result.errorId, status: 500 },
    });
    expect(result).toEqual({ message: 'Whoops!', errorId: expect.any(String) });
  });

  it('does not report framework 4xx errors such as missing routes', async () => {
    const event = { url: new URL('https://example.com/missing') } as Parameters<typeof handleError>[0]['event'];

    const result = await handleError({ kind: 'framework', error: { status: 404, message: 'Not Found' }, event });

    expect(captureExceptionMock).not.toHaveBeenCalled();
    expect(result).toEqual({ message: 'Whoops!' });
  });
});

describe('handleColorSchemeScript', () => {
  type HandleInput = Parameters<typeof handleColorSchemeScript>[0];
  type ResolveOptions = NonNullable<Parameters<HandleInput['resolve']>[1]>;

  async function transform(html: string) {
    let options: ResolveOptions | undefined;
    const resolve = vi.fn(async (_event: unknown, resolveOptions?: ResolveOptions) => {
      options = resolveOptions;
      return new Response('');
    }) as unknown as HandleInput['resolve'];
    await handleColorSchemeScript({ event: {} as HandleInput['event'], resolve });
    return options?.transformPageChunk?.({ html, done: true });
  }

  it('replaces the placeholder with the exact script text the CSP hash covers', async () => {
    const html = await transform(`<body>${COLOR_SCHEME_SCRIPT_PLACEHOLDER}<div></div></body>`);

    expect(html).toBe(`<body><script>${COLOR_SCHEME_SCRIPT}</script><div></div></body>`);
  });

  it('leaves chunks without the placeholder unchanged', async () => {
    expect(await transform('<p>$& and $1 stay literal</p>')).toBe('<p>$& and $1 stay literal</p>');
  });
});
