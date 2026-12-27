import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cacheFailures, timed } from '#lib/server/testing/fake-ioredis.ts';

const fetchMock = vi.fn();
vi.stubGlobal('fetch', fetchMock);

vi.mock('varlock/env', () => ({
  initVarlockEnv: vi.fn(),
  ENV: {
    USE_REDIS_CACHE: true,
    REDIS_URI: 'redis://test-host:6379',
    BANDCAMP_URL: 'https://bandcamp.com',
    BANDCAMP_USERNAME: 'testuser',
  },
}));

// Fake the ioredis boundary so the real redisService (and its fail-open handling) runs
const { fake } = await vi.hoisted(async () => {
  const { createFakeIoredis } = await import('#lib/server/testing/fake-ioredis.ts');
  return { fake: createFakeIoredis() };
});
vi.mock('ioredis', () => ({ Redis: fake.Redis }));
vi.mock('$app/env', () => ({ building: false }));
const redisGet = fake.commands.get;
const redisTtl = fake.commands.ttl;
const redisSetWithExpiry = fake.commands.set;

// The service keeps module-level state (shared scrape, cool-down), so load a fresh copy per test.
let fetchAlbums: typeof import('./bandcamp-api').fetchAlbums;

const makeAlbum = () => ({
  url: 'https://bandcamp.com/album/123',
  artwork: 'https://img.bandcamp.com/art.jpg',
  title: 'Test Album',
  artist: 'Test Artist',
});

type TestAlbum = ReturnType<typeof makeAlbum>;

// Parsing is covered in bandcamp-collection.test.ts; these pages only need to carry albums through.
const collectionPage = (...items: string[]) => `<html><body><ol>${items.join('')}</ol></body></html>`;
const collectionItem = ({ url, artwork, title, artist }: TestAlbum) => `
  <li class="collection-item-container">
    <div class="collection-item-art-container"><a href="${url}"><img src="${artwork}"></a></div>
    <div class="collection-title-details">
      <a class="item-link" href="${url}"><span class="item-link-alt">
        <div class="collection-item-title">${title}</div><div class="collection-item-artist">${artist}</div>
      </span></a>
    </div>
  </li>`;

const pageResponse = (html: string, status = 200) => new Response(html, { status });
const collectionWith = (...albums: TestAlbum[]) => pageResponse(collectionPage(...albums.map(collectionItem)));

beforeEach(async () => {
  vi.resetAllMocks();
  vi.resetModules();
  ({ fetchAlbums } = await import('./bandcamp-api'));
  vi.useFakeTimers();
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('fetchAlbums', () => {
  it('returns cached albums with TTL-derived cache-control on cache hit', async () => {
    redisGet.mockResolvedValueOnce(JSON.stringify([makeAlbum()]));
    redisTtl.mockResolvedValueOnce(3600);

    const result = await fetchAlbums();

    expect(result.albums).toHaveLength(1);
    expect(result.albums[0].title).toBe('Test Album');
    expect(result.cacheControl).toBe('max-age=3600');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  for (const ttl of [0, -1, -2]) {
    it(`returns cached albums with no-cache when the TTL is ${ttl}`, async () => {
      redisGet.mockResolvedValueOnce(JSON.stringify([makeAlbum()]));
      redisTtl.mockResolvedValueOnce(ttl);

      const result = await fetchAlbums();

      expect(result.albums).toHaveLength(1);
      expect(result.cacheControl).toBe('no-cache');
    });
  }

  it('scrapes, stores, and returns albums on cache miss', async () => {
    redisGet.mockResolvedValueOnce(null);
    fetchMock.mockResolvedValueOnce(collectionWith(makeAlbum()));

    const result = await fetchAlbums();

    expect(result.albums).toHaveLength(1);
    expect(result.albums[0].artist).toBe('Test Artist');
    expect(result.cacheControl).toBe('max-age=43200');
    expect(redisSetWithExpiry).toHaveBeenCalledOnce();
  });

  it("scrapes the username's collection page under BANDCAMP_URL", async () => {
    redisGet.mockResolvedValueOnce(null);
    fetchMock.mockResolvedValueOnce(collectionWith(makeAlbum()));

    await fetchAlbums();

    expect(fetchMock).toHaveBeenCalledWith(new URL('https://bandcamp.com/testuser'), expect.objectContaining({ signal: expect.any(AbortSignal) }));
  });

  it('returns empty albums with no-cache and skips store when scrape is empty', async () => {
    redisGet.mockResolvedValueOnce(null);
    fetchMock.mockResolvedValueOnce(pageResponse(collectionPage()));

    const result = await fetchAlbums();

    expect(result.albums).toEqual([]);
    expect(result.cacheControl).toBe('no-cache');
    expect(redisSetWithExpiry).not.toHaveBeenCalled();
  });

  it('returns empty albums with no-cache when Bandcamp answers with an error status', async () => {
    redisGet.mockResolvedValueOnce(null);
    fetchMock.mockImplementation(async () => pageResponse('Not found', 404));

    const { value: result } = await timed(fetchAlbums());

    expect(result.albums).toEqual([]);
    expect(result.cacheControl).toBe('no-cache');
    expect(redisSetWithExpiry).not.toHaveBeenCalled();
  });

  it('returns empty albums with no-cache when scrape throws', async () => {
    redisGet.mockResolvedValueOnce(null);
    fetchMock.mockRejectedValue(new Error('network down'));

    const { value: result } = await timed(fetchAlbums());

    expect(result.albums).toEqual([]);
    expect(result.cacheControl).toBe('no-cache');
  });
});

describe('fetchAlbums — Bandcamp slow or failing', () => {
  beforeEach(() => {
    redisGet.mockResolvedValue(null);
  });

  it('shares one scrape between concurrent cache misses', async () => {
    fetchMock.mockImplementation(async () => collectionWith(makeAlbum()));

    const results = await Promise.all([fetchAlbums(), fetchAlbums(), fetchAlbums()]);

    for (const result of results) expect(result).toEqual({ albums: [makeAlbum()], cacheControl: 'max-age=43200' });
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('serves an empty collection without contacting Bandcamp for 5 minutes after a failed scrape, then scrapes again', async () => {
    fetchMock.mockRejectedValue(new Error('network down'));
    await timed(fetchAlbums());
    fetchMock.mockReset();
    fetchMock.mockImplementation(async () => collectionWith(makeAlbum()));

    await vi.advanceTimersByTimeAsync(4 * 60 * 1000);
    const duringCooldown = await fetchAlbums();
    expect(duringCooldown).toEqual({ albums: [], cacheControl: 'no-cache' });
    expect(fetchMock).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(60 * 1000);
    const afterCooldown = await fetchAlbums();
    expect(afterCooldown).toEqual({ albums: [makeAlbum()], cacheControl: 'max-age=43200' });
    expect(redisSetWithExpiry).toHaveBeenCalledOnce();
  });

  describe('total time bound', () => {
    const TOTAL_BOUND_MS = 10_000;

    /** A server that accepts the request but stays silent until the caller gives up. */
    const neverAnswers = (_url: URL, { signal }: RequestInit) =>
      new Promise<Response>((_, reject) => {
        const abort = () => reject(signal?.reason);
        if (signal?.aborted) abort();
        signal?.addEventListener('abort', abort);
      });

    beforeEach(() => {
      // Vitest's fake clock doesn't drive the native AbortSignal.timeout
      vi.spyOn(AbortSignal, 'timeout').mockImplementation((ms) => {
        const controller = new AbortController();
        setTimeout(() => controller.abort(new DOMException('The operation was aborted due to timeout', 'TimeoutError')), ms);
        return controller.signal;
      });
    });

    async function resultAtBound() {
      const settled = vi.fn();
      fetchAlbums().then(settled);
      await vi.advanceTimersByTimeAsync(TOTAL_BOUND_MS);
      return settled;
    }

    it('gives up within the bound when Bandcamp never answers, then cools down', async () => {
      fetchMock.mockImplementation(neverAnswers);

      expect(await resultAtBound()).toHaveBeenCalledWith({ albums: [], cacheControl: 'no-cache' });
      expect(fetchMock).toHaveBeenCalledOnce();

      expect(await fetchAlbums()).toEqual({ albums: [], cacheControl: 'no-cache' });
      expect(fetchMock).toHaveBeenCalledOnce();
    });

    it('counts slow failed attempts and the backoff between them toward the bound', async () => {
      // Fails at 4.5 s, retries at 5 s, fails at 9.5 s: the bound passes during the 1 s backoff
      fetchMock.mockImplementation(async () => {
        await new Promise((resolve) => setTimeout(resolve, 4_500));
        return pageResponse('Unavailable', 503);
      });

      expect(await resultAtBound()).toHaveBeenCalledWith({ albums: [], cacheControl: 'no-cache' });
      await vi.runAllTimersAsync();
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it('still retries a quick failure', async () => {
      fetchMock.mockRejectedValueOnce(new Error('connection reset')).mockResolvedValueOnce(collectionWith(makeAlbum()));

      const { value } = await timed(fetchAlbums());

      expect(value.albums).toEqual([makeAlbum()]);
    });
  });

  it('still serves cached albums during the cool-down', async () => {
    fetchMock.mockRejectedValue(new Error('network down'));
    await timed(fetchAlbums());

    redisGet.mockResolvedValueOnce(JSON.stringify([makeAlbum()]));
    redisTtl.mockResolvedValueOnce(60);

    expect(await fetchAlbums()).toEqual({ albums: [makeAlbum()], cacheControl: 'max-age=60' });
  });
});

describe('fetchAlbums — Redis unavailable', () => {
  for (const [failure, command] of Object.entries(cacheFailures)) {
    it(`scrapes fresh albums within a second when the cache read ${failure}`, async () => {
      redisGet.mockImplementation(command);
      fetchMock.mockResolvedValueOnce(collectionWith(makeAlbum()));

      const { value, elapsedMs } = await timed(fetchAlbums());

      expect(value.albums).toHaveLength(1);
      expect(elapsedMs).toBeLessThanOrEqual(1000);
    });

    it(`still returns the scraped albums when the cache write ${failure}`, async () => {
      redisGet.mockResolvedValue(null);
      redisSetWithExpiry.mockImplementation(command);
      fetchMock.mockResolvedValueOnce(collectionWith(makeAlbum()));

      const { value, elapsedMs } = await timed(fetchAlbums());

      expect(value.albums).toHaveLength(1);
      expect(value.cacheControl).toBe('max-age=43200');
      expect(elapsedMs).toBeLessThanOrEqual(1000);
    });
  }
});
