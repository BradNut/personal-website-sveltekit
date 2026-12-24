/** The months (0 = January) of the Snow Season, when the site shows falling snow: November through February. */
export const SNOW_SEASON_MONTHS: ReadonlySet<number> = new Set([10, 11, 0, 1]);

/** The options of the snow toggle (the Snow Choice); `on` is the default when nothing is remembered. */
export const SNOW_CHOICES = {
  on: 'on',
  off: 'off',
} as const;

export type SnowChoice = (typeof SNOW_CHOICES)[keyof typeof SNOW_CHOICES];

/** Where the Snow Choice is remembered in `localStorage`. */
export const SNOW_STORAGE_KEY = 'snow-choice';

/** The Umami event sent when a reader turns the snow on or off. */
export const SNOW_CHANGE_EVENT = 'Snow Change';

export function isSnowChoice(value: unknown): value is SnowChoice {
  return Object.values<unknown>(SNOW_CHOICES).includes(value);
}
