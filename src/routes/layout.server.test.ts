import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('./$types', () => ({}));

import { load } from './+layout.server.js';

type LoadEvent = Parameters<typeof load>[0];

// Sentry's load wrapper reads the route, URL and request
const url = new URL('http://localhost/');
const event = { route: { id: '/' }, url, request: new Request(url) } as unknown as LoadEvent;

// SEASON_DATE is unset here; seasonDate's own tests cover a pinned date.
describe('root layout server load', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it.each([
    ['snow in December', new Date(2026, 11, 18, 12), 'snow', false],
    ['leaves in August', new Date(2026, 7, 18, 12), 'leaves', false],
    ['pumpkins without the Halloween Accent in October', new Date(2026, 9, 18, 12), 'pumpkins', false],
    ['pumpkins with the Halloween Accent on October 31', new Date(2026, 9, 31, 12), 'pumpkins', true],
    ['nothing in June', new Date(2026, 5, 18, 12), null, false],
  ])('reports %s', async (_, now, seasonalEffect, halloween) => {
    vi.useFakeTimers({ now, toFake: ['Date'] });
    expect(await load(event)).toEqual({ seasonalEffect, halloween });
  });
});
