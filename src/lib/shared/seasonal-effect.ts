import {
  type EffectChoice,
  HALLOWEEN_CHOICE,
  HALLOWEEN_EFFECT,
  OFF_CHOICE,
  SEASONAL_CHOICE,
  SEASONAL_EFFECT_KEYS,
  SEASONAL_EFFECTS,
  type SeasonalEffect,
  type SeasonalEffectConfig,
} from '#lib/constants/seasonal-effects.ts';

/** The Seasonal Effect in season on `date`, by the month in the runtime's time zone (UTC on the server). */
export function activeSeasonalEffect(date: Date): SeasonalEffect | null {
  const inSeason = ({ months }: SeasonalEffectConfig) => months.includes(date.getMonth());
  return SEASONAL_EFFECT_KEYS.find((effect) => inSeason(SEASONAL_EFFECTS[effect])) ?? null;
}

/** The effect an Effect Choice shows while `inSeason` is the one in season. */
export function effectToShow(choice: EffectChoice, inSeason: SeasonalEffect | null): SeasonalEffect | null {
  if (choice === OFF_CHOICE) return null;
  if (choice === HALLOWEEN_CHOICE) return HALLOWEEN_EFFECT;
  return choice === SEASONAL_CHOICE ? inSeason : choice;
}

/** Whether `date` is October 31, the day of the Halloween Accent, in the runtime's time zone. */
export function isHalloween(date: Date): boolean {
  return date.getMonth() === 9 && date.getDate() === 31;
}

/**
 * The day seasonal effects are picked by: `pinned` (a YYYY-MM-DD SEASON_DATE, set by e2e and Lighthouse runs)
 * when given, else `now`. A pinned date is read at noon, so its day is the same in every time zone.
 */
export function seasonDate(pinned: string | undefined, now = new Date()): Date {
  return pinned ? new Date(`${pinned}T12:00:00`) : now;
}
