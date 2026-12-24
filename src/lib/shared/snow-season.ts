import { SNOW_SEASON_MONTHS } from '#lib/constants/snow.ts';

/** Whether `date` falls in the Snow Season, by the month in the runtime's time zone (UTC on the server). */
export function isSnowSeason(date: Date): boolean {
  return SNOW_SEASON_MONTHS.has(date.getMonth());
}
