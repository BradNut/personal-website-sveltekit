import type { Handle } from '@sveltejs/kit/hooks';
import { ENV } from 'varlock/env';
import { ACCENT_ATTRIBUTE } from '#lib/constants/seasonal-effects.ts';
import { HALLOWEEN_ACCENT_SCRIPT } from '#lib/shared/halloween-accent-script.ts';
import { isHalloween, seasonDate } from '#lib/shared/seasonal-effect.ts';

/**
 * Gets the Halloween Accent (`global.pcss`) right from the first paint: marks `<html>` on October 31, and adds the
 * script that marks it for readers who picked Halloween in the effects menu.
 */
export const handleHalloweenAccent: Handle = ({ event, resolve }) => {
  const halloween = isHalloween(seasonDate(ENV.SEASON_DATE));
  return resolve(event, {
    transformPageChunk: ({ html }) => {
      // A function replacement, so any `$` in the script stays literal
      const page = html.replace('</head>', () => `<script>${HALLOWEEN_ACCENT_SCRIPT}</script></head>`);
      return halloween ? page.replace('<html ', `<html ${ACCENT_ATTRIBUTE}="halloween" `) : page;
    },
  });
};
