import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { Album } from '#lib/types/album.ts';
import BandcampAlbum from './bandcamp-album.svelte';

const album: Album = {
  artist: 'Some Artist',
  artwork: 'https://f4.bcbits.com/img/a1.jpg',
  title: 'Some Album',
  url: 'https://someartist.bandcamp.com/album/some-album',
};

describe('BandcampAlbum', () => {
  it('renders one link that opens the album in a new tab without leaking the referrer', () => {
    const { body } = render(BandcampAlbum, { props: { album } });
    expect(body.match(/<a\s/g)).toHaveLength(1);
    expect(body).toContain(`href="${album.url}"`);
    expect(body).toContain('target="_blank"');
    expect(body).toContain('rel="noopener noreferrer"');
  });

  it('marks the link as opening in a new tab, visually and for screen readers', () => {
    const { body } = render(BandcampAlbum, { props: { album } });
    expect(body).toContain('class="new-tab-indicator');
    expect(body).toContain('(opens in a new tab)');
  });

  it('names the link by title and artist, leaving the artwork decorative', () => {
    const { body } = render(BandcampAlbum, { props: { album } });
    expect(body).toContain('Some Album');
    expect(body).toContain('Some Artist');
    expect(body).toContain('alt=""');
  });
});
