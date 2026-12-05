import { MANIFEST_MAX_AGE } from '#lib/constants/cache-control.ts';
import { BACKGROUND_COLOR, THEME_COLOR } from '#lib/constants/theme.ts';
import type { RequestHandler } from './$types';

// Served from a route (not `static/`) so its colors come from the same constants as the page head.
const manifest = {
  name: 'Bradley Shellnut',
  short_name: 'Shellnut',
  start_url: '/',
  display: 'standalone',
  theme_color: THEME_COLOR.dark,
  background_color: BACKGROUND_COLOR,
  icons: [
    { src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml' },
    { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
  ],
} as const;

export const GET: RequestHandler = () =>
  new Response(JSON.stringify(manifest), {
    headers: { 'content-type': 'application/manifest+json', 'cache-control': MANIFEST_MAX_AGE },
  });
