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

vi.mock('#lib/util/retry.ts', () => ({
  retryWithBackoff: (fn: () => Promise<unknown>) => fn(),
}));

import { fetchAlbums, parseCollectionPage } from './bandcamp-api';

const makeAlbum = () => ({
  url: 'https://bandcamp.com/album/123',
  artwork: 'https://img.bandcamp.com/art.jpg',
  title: 'Test Album',
  artist: 'Test Artist',
});

type Album = ReturnType<typeof makeAlbum>;

/** One collection item in Bandcamp's markup; fields left out are missing from the page. */
const collectionItem = ({ url, artwork, title, artist }: Partial<Album>) => `
  <li class="collection-item-container">
    <div class="collection-item-art-container"><a href="${url ?? ''}">${artwork === undefined ? '' : `<img src="${artwork}">`}</a></div>
    <div class="collection-title-details">
      <a class="item-link"${url === undefined ? '' : ` href="${url}"`}>
        <span class="item-link-alt">
          ${title === undefined ? '' : `<div class="collection-item-title">${title}</div>`}
          ${artist === undefined ? '' : `<div class="collection-item-artist">${artist}</div>`}
        </span>
      </a>
    </div>
  </li>`;

const collectionPage = (...items: string[]) => `<!DOCTYPE html><html><body><ol class="collection-grid">${items.join('')}</ol></body></html>`;

const pageResponse = (html: string, status = 200) => new Response(html, { status });
const collectionWith = (...albums: Album[]) => pageResponse(collectionPage(...albums.map(collectionItem)));

beforeEach(() => {
  vi.resetAllMocks();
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
    fetchMock.mockResolvedValueOnce(pageResponse('Not found', 404));

    const result = await fetchAlbums();

    expect(result.albums).toEqual([]);
    expect(result.cacheControl).toBe('no-cache');
    expect(redisSetWithExpiry).not.toHaveBeenCalled();
  });

  it('returns empty albums with no-cache when scrape throws', async () => {
    redisGet.mockResolvedValueOnce(null);
    fetchMock.mockRejectedValueOnce(new Error('network down'));

    const result = await fetchAlbums();

    expect(result.albums).toEqual([]);
    expect(result.cacheControl).toBe('no-cache');
  });
});

describe('fetchAlbums — Redis unavailable', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.useRealTimers();
  });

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

describe('parseCollectionPage', () => {
  it('reads every album on the page in page order', () => {
    const second = { ...makeAlbum(), url: 'https://bandcamp.com/album/456', title: 'Second' };
    expect(parseCollectionPage(collectionPage(collectionItem(makeAlbum()), collectionItem(second)))).toEqual([makeAlbum(), second]);
  });

  it('trims whitespace and decodes HTML entities in the title and artist', () => {
    const [album] = parseCollectionPage(
      collectionPage(collectionItem({ ...makeAlbum(), title: '\n  Rock &amp; Roll  ', artist: ' by A&#39;s Band ' })),
    );
    expect(album.title).toBe('Rock & Roll');
    expect(album.artist).toBe("by A's Band");
  });

  it('reads missing fields as empty strings', () => {
    expect(parseCollectionPage(collectionPage(collectionItem({})))).toEqual([{ url: '', artwork: '', title: '', artist: '' }]);
  });

  it('ignores markup outside collection items', () => {
    const stray = '<div class="collection-title-details"><a class="item-link" href="https://stray.example"></a></div>';
    expect(parseCollectionPage(`${stray}${collectionPage(collectionItem(makeAlbum()))}`)).toEqual([makeAlbum()]);
  });

  it('returns no albums for a page without a collection or for non-HTML', () => {
    expect(parseCollectionPage('<html><body><p>Private collection</p></body></html>')).toEqual([]);
    expect(parseCollectionPage('')).toEqual([]);
    expect(parseCollectionPage('{"not":"html"}')).toEqual([]);
  });
});
