import { render } from 'svelte/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReadingResult } from '#lib/services/jelu-api.ts';

vi.mock('./$types', () => ({}));
const fetchReadingSummary = vi.hoisted(() => vi.fn<() => Promise<ReadingResult>>());
vi.mock('#lib/services/jelu-api.ts', () => ({ fetchReadingSummary }));

import { load } from './+page.server.ts';
import Page from './+page.svelte';

const setHeaders = vi.fn();

/** What a reader gets for a reading result: the load's headers and the rendered page. */
async function openPage(result: ReadingResult) {
  fetchReadingSummary.mockResolvedValue(result);
  const url = new URL('http://localhost/reading');
  // Sentry wraps every load and reads the request and route
  const data = await load({ url, setHeaders, request: new Request(url), route: { id: '/reading' } } as never);
  return render(Page, { props: { data } as never }).body;
}

describe('/reading', () => {
  beforeEach(() => setHeaders.mockReset());

  it('says so when reading data is unavailable, and is not cached after a failure', async () => {
    const body = await openPage({ summary: null, cacheControl: 'no-cache' });

    expect(body).toContain('unavailable');
    expect(setHeaders).toHaveBeenCalledWith({ 'cache-control': 'no-cache' });
  });

  it('shows neither the section nor the message when nothing is in progress', async () => {
    const body = await openPage({ summary: { currentlyReading: [] }, cacheControl: 'max-age=43200' });

    expect(body).toContain('Reading</h1>');
    expect(body).not.toContain('Currently reading');
    expect(body).not.toContain('unavailable');
    expect(setHeaders).toHaveBeenCalledWith({ 'cache-control': 'max-age=43200' });
  });
});
