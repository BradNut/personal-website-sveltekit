import { ENV } from 'varlock/env';
import { activeSeasonalEffect, isHalloween, seasonDate } from '#lib/shared/seasonal-effect.ts';
import type { LayoutServerLoad } from './$types';

// Decided on the server, so every reader gets the effect of the same day whatever their clock says.
export const load: LayoutServerLoad = () => {
  const today = seasonDate(ENV.SEASON_DATE);
  return { seasonalEffect: activeSeasonalEffect(today), halloween: isHalloween(today) };
};
