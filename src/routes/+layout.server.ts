import { ENV } from 'varlock/env';
import { isSnowSeason, seasonDate } from '#lib/shared/snow-season.ts';
import type { LayoutServerLoad } from './$types';

// Decided on the server so the header renders the snow toggle in the first paint, not after hydration.
export const load: LayoutServerLoad = () => ({ snowSeason: isSnowSeason(seasonDate(ENV.SEASON_DATE)) });
