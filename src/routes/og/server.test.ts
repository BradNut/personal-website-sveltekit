import { beforeEach, describe, expect, it, vi } from 'vitest';
import { type OgImageFields, resolveOgImageUrl } from '#lib/server/og-image-url.ts';

const componentToPngMock = vi.fn();

vi.mock('#lib/render-image.ts', () => ({
  componentToPng: (...args: unknown[]) => componentToPngMock(...args),
}));

vi.mock('#lib/components/social-image-card.svelte', () => ({ default: {} }));

vi.mock('#lib/assets/images/b_shell_nut_favicon.png', () => ({ default: '/favicon-asset.png' }));

vi.mock('$app/server', () => ({
  read: () => new Response(new Uint8Array([1, 2, 3])),
}));

import { GET } from './+server.js';

function eventFor(url: URL) {
  return { url } as Parameters<typeof GET>[0];
}

/** A request for a card the way the meta tags link to it. */
function makeEvent(fields: Partial<OgImageFields> = {}) {
  return eventFor(new URL(resolveOgImageUrl(new URL('http://localhost/'), fields as OgImageFields))); // NOSONAR - localhost test fixture
}

beforeEach(() => {
  componentToPngMock.mockReset();
});

describe('GET /og', () => {
  it('calls componentToPng with all params', async () => {
    const fakeResponse = new Response('png-data');
    componentToPngMock.mockReturnValueOnce(fakeResponse);

    const event = makeEvent({ header: 'My Header', page: 'Home', content: 'Some content' });
    const result = await GET(event);

    expect(await result.text()).toBe('png-data');
    expect(componentToPngMock).toHaveBeenCalledOnce();

    const [, props, h, w] = componentToPngMock.mock.calls[0];
    expect(props.header).toBe('My Header');
    expect(props.page).toBe('Home');
    expect(props.content).toBe('Some content');
    expect(props.image).toBe('data:image/png;base64,AQID');
    expect(props.width).toBe('1200');
    expect(props.height).toBe('630');
    expect(props.url).toBe('http://localhost/'); // NOSONAR - localhost test fixture
    expect(h).toBe(630);
    expect(w).toBe(1200);
  });

  it('defaults missing optional params', async () => {
    componentToPngMock.mockReturnValueOnce(new Response('png'));

    const event = makeEvent({ content: 'Only content' });
    await GET(event);

    const [, props] = componentToPngMock.mock.calls[0];
    expect(props.header).toBeUndefined();
    expect(props.page).toBeUndefined();
    expect(props.content).toBe('Only content');
  });

  it('defaults content to empty string when missing', async () => {
    componentToPngMock.mockReturnValueOnce(new Response('png'));

    const event = makeEvent();
    await GET(event);

    const [, props] = componentToPngMock.mock.calls[0];
    expect(props.content).toBe('');
  });

  it('cuts overlong fields to their maximum before rendering', async () => {
    componentToPngMock.mockResolvedValueOnce(new Response('png'));

    await GET(makeEvent({ header: 'h'.repeat(5000), page: 'p'.repeat(5000), content: 'c'.repeat(5000) }));

    const [, props] = componentToPngMock.mock.calls[0];
    expect(props.header).toBe('h'.repeat(60));
    expect(props.page).toBe('p'.repeat(100));
    expect(props.content).toBe('c'.repeat(200));
  });

  it('never cuts a character in half', async () => {
    componentToPngMock.mockResolvedValueOnce(new Response('png'));

    await GET(makeEvent({ header: `${'h'.repeat(59)}🐝🐝` }));

    const [, props] = componentToPngMock.mock.calls[0];
    expect(props.header).toBe(`${'h'.repeat(59)}🐝`);
  });

  it('keeps the longest text the site generates whole', async () => {
    componentToPngMock.mockResolvedValueOnce(new Response('png'));
    const longest = {
      header: 'Articles Page 999 | bradleyshellnut.com',
      page: 'My thoughts on personal internet privacy.',
      // A Note without a description: up to 160 characters of its opening text, then an ellipsis
      content: `${'n'.repeat(160)}…`,
    };

    await GET(makeEvent(longest));

    const [, props] = componentToPngMock.mock.calls[0];
    expect(props).toMatchObject(longest);
  });

  it('fails when rendering fails, so SvelteKit answers 500 and reports the error', async () => {
    componentToPngMock.mockImplementationOnce(() => {
      throw new Error('render failed');
    });

    await expect(GET(makeEvent({ header: 'Failing card' }))).rejects.toThrow('render failed');
  });

  it('serves a repeat request for the same card without rendering again', async () => {
    componentToPngMock.mockResolvedValue(new Response('repeat-png', { headers: { 'content-type': 'image/png', 'cache-control': 'public' } }));

    for (let request = 0; request < 3; request++) {
      const response = await GET(makeEvent({ header: 'Repeat card' }));
      expect(await response.text()).toBe('repeat-png');
      expect(response.headers.get('content-type')).toBe('image/png');
      expect(response.headers.get('cache-control')).toBe('public');
    }

    expect(componentToPngMock).toHaveBeenCalledOnce();
  });

  it('keeps at most 100 images, dropping the least recently requested one', async () => {
    componentToPngMock.mockImplementation(async () => new Response('png'));
    const request = (page: string) => GET(makeEvent({ header: 'Bounded', page }));

    await request('kept');
    await request('dropped');
    for (let i = 0; i < 98; i++) await request(`filler ${i}`);
    await request('kept'); // The cache is full; this makes 'dropped' the least recently requested
    await request('one more');
    componentToPngMock.mockClear();

    await request('kept');
    expect(componentToPngMock).not.toHaveBeenCalled();
    await request('dropped');
    expect(componentToPngMock).toHaveBeenCalledOnce();
  });

  it('renders once for simultaneous requests for the same card', async () => {
    componentToPngMock.mockImplementation(async () => new Response('png'));

    const responses = await Promise.all([1, 2, 3].map(() => GET(makeEvent({ header: 'Simultaneous' }))));

    expect(await Promise.all(responses.map((response) => response.text()))).toEqual(['png', 'png', 'png']);
    expect(componentToPngMock).toHaveBeenCalledOnce();
  });

  it('renders again after a failure', async () => {
    componentToPngMock.mockRejectedValueOnce(new Error('render failed')).mockResolvedValueOnce(new Response('png'));
    const event = makeEvent({ header: 'Fails once' });

    await expect(GET(event)).rejects.toThrow('render failed');

    expect(await (await GET(event)).text()).toBe('png');
  });

  it('renders again in a new year, because the footer shows the year', async () => {
    componentToPngMock.mockImplementation(async () => new Response('png'));
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date(2026, 11, 31, 12));
      await GET(makeEvent({ header: 'New year' }));
      vi.setSystemTime(new Date(2027, 0, 1, 12));
      await GET(makeEvent({ header: 'New year' }));
    } finally {
      vi.useRealTimers();
    }

    expect(componentToPngMock).toHaveBeenCalledTimes(2);
  });

  describe('requests the site did not sign', () => {
    const fields = { header: 'Official news', page: 'Page', content: 'Content' };

    function tampered(change: (params: URLSearchParams) => void) {
      const { url } = makeEvent(fields);
      change(url.searchParams);
      return eventFor(url);
    }

    it.each([
      ['unsigned', () => tampered((params) => params.delete('signature'))],
      ['tampered', () => tampered((params) => params.set('header', 'Fake news'))],
      ['wrong-secret', () => eventFor(new URL(resolveOgImageUrl(new URL('http://localhost/'), fields, { secret: 'not-the-secret' })))],
    ])('answers 404 to an %s request without rendering', async (_, makeRequest) => {
      componentToPngMock.mockResolvedValue(new Response('png'));

      await expect(GET(makeRequest())).rejects.toMatchObject({ status: 404 });
      expect(componentToPngMock).not.toHaveBeenCalled();
    });

    it('answers 404 to a tampered request that only differs past the cut, even when the card is cached', async () => {
      componentToPngMock.mockResolvedValue(new Response('png'));
      const event = makeEvent({ header: 'h'.repeat(70) });
      await GET(event);

      event.url.searchParams.set('header', 'h'.repeat(80));

      await expect(GET(event)).rejects.toMatchObject({ status: 404 });
    });
  });
});
