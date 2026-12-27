import { selectAll, selectOne } from 'css-select';
import type { AnyNode, Element } from 'domhandler';
import { getAttributeValue, textContent } from 'domutils';
import { parseDocument } from 'htmlparser2';
import { parseWebUrl } from '#lib/shared/web-url.ts';
import type { Album } from '#lib/types/album.ts';

/** Where each album field sits inside one `.collection-item-container` on a Bandcamp collection page. */
const ALBUM_SELECTORS = {
  item: '.collection-item-container',
  url: '.collection-title-details > a.item-link',
  artwork: 'div.collection-item-art-container a img',
  title: 'span.item-link-alt > div.collection-item-title',
  artist: 'span.item-link-alt > div.collection-item-artist',
} as const;

/**
 * Reads the albums from a Bandcamp collection page. A missing title or artist reads as an empty string; an album whose
 * link or artwork isn't a web URL is left out.
 */
export function parseCollectionPage(html: string): Album[] {
  const document = parseDocument(html);
  const text = (item: Element, selector: string) => {
    const element = selectOne<AnyNode, Element>(selector, item);
    return element ? textContent(element).trim() : '';
  };
  const attribute = (item: Element, selector: string, name: string) => {
    const element = selectOne<AnyNode, Element>(selector, item);
    return (element && getAttributeValue(element, name)) || '';
  };

  return selectAll<AnyNode, Element>(ALBUM_SELECTORS.item, document)
    .map((item) => ({
      url: attribute(item, ALBUM_SELECTORS.url, 'href'),
      artwork: attribute(item, ALBUM_SELECTORS.artwork, 'src'),
      title: text(item, ALBUM_SELECTORS.title),
      artist: text(item, ALBUM_SELECTORS.artist),
    }))
    .filter(({ url, artwork }) => parseWebUrl(url) && parseWebUrl(artwork));
}
