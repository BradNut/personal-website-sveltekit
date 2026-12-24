import type { Handle } from '@sveltejs/kit/hooks';
import { ENV } from 'varlock/env';
import { isHalloween, seasonDate } from '#lib/shared/seasonal-effect.ts';

/**
 * Marks `<html>` on October 31, which switches the accent role tokens to the Halloween Accent (`global.pcss`).
 * Done on the server so the accent is right from the first paint.
 */
export const handleHalloweenAccent: Handle = ({ event, resolve }) => {
  if (!isHalloween(seasonDate(ENV.SEASON_DATE))) return resolve(event);
  return resolve(event, {
    transformPageChunk: ({ html }) => html.replace('<html ', '<html data-accent="halloween" '),
  });
};
