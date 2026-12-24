import { ENV } from 'varlock/env';
import { activeSeasonalEffect, seasonDate } from '#lib/shared/seasonal-effect.ts';
import type { LayoutServerLoad } from './$types';

// Decided on the server, so every reader gets the effect of the same day whatever their clock says.
export const load: LayoutServerLoad = () => ({ seasonalEffect: activeSeasonalEffect(seasonDate(ENV.SEASON_DATE)) });
