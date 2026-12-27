import { describe, expect, it } from 'vitest';
import { parseCollectionPage } from './bandcamp-collection.ts';

const makeAlbum = () => ({
  url: 'https://bandcamp.com/album/123',
  artwork: 'https://img.bandcamp.com/art.jpg',
  title: 'Test Album',
  artist: 'Test Artist',
});

type TestAlbum = ReturnType<typeof makeAlbum>;

/** One collection item in Bandcamp's markup; fields left out are missing from the page. */
const collectionItem = ({ url, artwork, title, artist }: Partial<TestAlbum>) => `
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

  it('reads a missing title or artist as an empty string', () => {
    const { url, artwork } = makeAlbum();
    expect(parseCollectionPage(collectionPage(collectionItem({ url, artwork })))).toEqual([{ url, artwork, title: '', artist: '' }]);
  });

  it('keeps albums with http: and https: addresses', () => {
    const album = { ...makeAlbum(), url: 'http://bandcamp.com/album/123', artwork: 'http://img.bandcamp.com/art.jpg' };
    expect(parseCollectionPage(collectionPage(collectionItem(album), collectionItem(makeAlbum())))).toEqual([album, makeAlbum()]);
  });

  describe.each(['url', 'artwork'] as const)('with an unusable %s', (field) => {
    it.each([
      ['javascript:', 'javascript:alert(1)'],
      ['disguised javascript:', ' JaVa&#9;Script:alert(1)'],
      ['data:', 'data:image/svg+xml,<svg/>'],
      ['ftp:', 'ftp://bandcamp.com/album/123'],
      ['malformed', 'https://'],
      ['relative', '/album/123'],
      ['empty', ''],
      ['missing', undefined],
    ])('leaves out only the album whose value is %s', (_kind, value) => {
      const unusable = { ...makeAlbum(), title: 'Unusable', [field]: value };
      expect(parseCollectionPage(collectionPage(collectionItem(unusable), collectionItem(makeAlbum())))).toEqual([makeAlbum()]);
    });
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
