import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('./$types', () => ({}));

import { load } from './+layout.server.js';

type LoadEvent = Parameters<typeof load>[0];

// Sentry's load wrapper reads the route, URL and request
const url = new URL('http://localhost/');
const event = { route: { id: '/' }, url, request: new Request(url) } as unknown as LoadEvent;

describe('root layout server load', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('reports the Snow Season in December', async () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 18, 12), toFake: ['Date'] });
    expect(await load(event)).toEqual({ snowSeason: true });
  });

  it('reports no Snow Season in June', async () => {
    vi.useFakeTimers({ now: new Date(2026, 5, 18, 12), toFake: ['Date'] });
    expect(await load(event)).toEqual({ snowSeason: false });
  });
});
