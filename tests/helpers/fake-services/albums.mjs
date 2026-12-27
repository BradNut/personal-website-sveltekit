// The fake Bandcamp collection, shared by `server.mjs` and `fixture.ts`. Artwork is a same-origin image
// from `static/`, so the Content Security Policy's `img-src` allows it as it allows Bandcamp's CDN.
// Its URL is absolute, like Bandcamp's own.

/** @typedef {{ url: string; artwork: string; title: string; artist: string }} FakeAlbum */

/** The preview server e2e and Lighthouse runs browse; the only origin allowed to post Sentry envelopes to the fake. */
export const APP_ORIGIN = 'http://localhost:4173';

/** The Bandcamp username the e2e app server scrapes; the fake answers only for it. */
export const BANDCAMP_USERNAME = 'test-user';

/**
 * Seven albums, one more than the home page shows. Long titles and artists wrap on phones, where the
 * list is a scroll box.
 * @type {FakeAlbum[]}
 */
export const albums = [
  ['Fake Album One', 'Fake Artist'],
  ['A Much Longer Fake Album Title That Truncates', 'An Artist With A Long Wrapping Name'],
  ['Fake Album Three', 'Another Fake Artist'],
  ['Fake Album Four', 'The Fake Ensemble'],
  ['Fake Album Five', 'Fake Artist'],
  ['Fake Album Six', 'A Second Artist With A Long Wrapping Name'],
  ['Fake Album Seven', 'Never Shown'],
].map(([title, artist], index) => ({
  url: `https://fake-artist.example/album/${index + 1}`,
  artwork: `${APP_ORIGIN}/icon-512.png`,
  title,
  artist: `by ${artist}`,
}));

/** @param {string} text */
const escapeHtml = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** A collection page with just the markup `scrapeAlbums` in `bandcamp-api.ts` reads. */
export function collectionPage() {
  const items = albums
    .map(
      ({ url, artwork, title, artist }) => `
      <li class="collection-item-container">
        <div class="collection-item-art-container"><a href="${escapeHtml(url)}"><img src="${escapeHtml(artwork)}" alt=""></a></div>
        <div class="collection-title-details">
          <a class="item-link" href="${escapeHtml(url)}">
            <span class="item-link-alt">
              <div class="collection-item-title">${escapeHtml(title)}</div>
              <div class="collection-item-artist">${escapeHtml(artist)}</div>
            </span>
          </a>
        </div>
      </li>`,
    )
    .join('');
  return `<!DOCTYPE html><html><body><ol class="collection-grid">${items}</ol></body></html>`;
}
