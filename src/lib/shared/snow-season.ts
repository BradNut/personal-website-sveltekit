import { SNOW_SEASON_MONTHS } from '#lib/constants/snow.ts';

/** Whether `date` falls in the Snow Season, by the month in the runtime's time zone (UTC on the server). */
export function isSnowSeason(date: Date): boolean {
  return SNOW_SEASON_MONTHS.has(date.getMonth());
}

/**
 * The day seasonal effects are picked by: `pinned` (a YYYY-MM-DD SEASON_DATE, set by e2e and Lighthouse runs)
 * when given, else `now`. A pinned date is read at noon, so its month is the same in every time zone.
 */
export function seasonDate(pinned: string | undefined, now = new Date()): Date {
  return pinned ? new Date(`${pinned}T12:00:00`) : now;
}
