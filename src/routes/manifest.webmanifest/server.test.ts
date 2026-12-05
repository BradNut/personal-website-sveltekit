import { describe, expect, it } from 'vitest';
import { GET } from './+server.js';

interface ManifestIcon {
  src: string;
  sizes: string;
  type: string;
}

async function getManifest() {
  const response = await GET({} as Parameters<typeof GET>[0]);
  return { response, manifest: await response.json() };
}

describe('GET /manifest.webmanifest', () => {
  it('is served with the web app manifest content type', async () => {
    const { response } = await getManifest();

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('application/manifest+json');
  });

  it('names the site and opens it standalone at the home page', async () => {
    const { manifest } = await getManifest();

    expect(manifest).toMatchObject({
      name: 'Bradley Shellnut',
      short_name: 'Shellnut',
      start_url: '/',
      display: 'standalone',
    });
  });

  it('uses the site theme-color and page background colors', async () => {
    const { manifest } = await getManifest();

    // Literal values, not the constants: a changed constant should fail here and be reviewed.
    expect(manifest.theme_color).toBe('#272727');
    expect(manifest.background_color).toBe('#131415');
  });

  it('lists the SVG icon and the 192 and 512 PNG icons', async () => {
    const { manifest } = await getManifest();
    const icons: ManifestIcon[] = manifest.icons;

    expect(icons).toContainEqual({ src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml' });
    expect(icons).toContainEqual({ src: '/icon-192.png', sizes: '192x192', type: 'image/png' });
    expect(icons).toContainEqual({ src: '/icon-512.png', sizes: '512x512', type: 'image/png' });
  });
});
