/** A range a value is picked from at random. */
interface Range {
  readonly min: number;
  readonly max: number;
}

/** A CSS custom property holding a role color (`src/styles/global.pcss`). */
type ColorToken = `--${string}`;

/** One kind of particle: its shape and color, and how often it falls relative to the effect's other kinds. */
export type ParticleKind = { readonly weight: number; readonly color: ColorToken } & (
  | { readonly shape: 'circle' | 'leaf' }
  | { readonly shape: 'acorn'; readonly capColor: ColorToken }
  | { readonly shape: 'pumpkin'; readonly stemColor: ColorToken }
);

/** How an effect's particles look and move. */
export interface ParticleConfig {
  readonly kinds: readonly ParticleKind[];
  /** How many fall on wide and on narrow screens. */
  readonly count: { readonly wide: number; readonly narrow: number };
  /** The radius: half a particle's length (CSS px). */
  readonly radius: Range;
  readonly alpha: Range;
  /** Seconds a particle takes to fall one screen height. */
  readonly fallSeconds: Range;
  /** The fastest steady sideways drift, either way (px/s). */
  readonly maxDrift: number;
  /** Side-to-side sway: its top speed (px/s) and how long one full swing takes (s). */
  readonly sway: { readonly speed: Range; readonly seconds: number };
  /** The fastest spin, either way (radians/s). */
  readonly maxSpin: number;
}

export interface SeasonalEffectConfig {
  /** The effect's name in the effects menu. */
  readonly label: string;
  /** The months (0 = January) the effect is in season. No two effects may share one. */
  readonly months: readonly number[];
  readonly particles: ParticleConfig;
}

/** Every Seasonal Effect. Each one gets an effects menu option, whose icon is set in `effects-menu.svelte`. */
export const SEASONAL_EFFECTS = {
  snow: {
    label: 'Snow',
    months: [10, 11, 0, 1],
    particles: {
      kinds: [{ shape: 'circle', color: '--snowColor', weight: 1 }],
      count: { wide: 100, narrow: 50 },
      radius: { min: 0.5, max: 5 },
      alpha: { min: 0, max: 1 },
      fallSeconds: { min: 15, max: 40 },
      maxDrift: 4,
      sway: { speed: { min: 0, max: 0 }, seconds: 1 },
      maxSpin: 0,
    },
  },
  leaves: {
    label: 'Autumn leaves',
    months: [7, 8],
    particles: {
      kinds: [
        { shape: 'leaf', color: '--leafRed', weight: 3 },
        { shape: 'leaf', color: '--leafOrange', weight: 3 },
        { shape: 'leaf', color: '--leafGold', weight: 3 },
        { shape: 'acorn', color: '--acornNut', capColor: '--acornCap', weight: 1 },
      ],
      count: { wide: 40, narrow: 20 },
      radius: { min: 7, max: 12 },
      alpha: { min: 0.7, max: 1 },
      fallSeconds: { min: 14, max: 28 },
      maxDrift: 6,
      sway: { speed: { min: 15, max: 40 }, seconds: 4 },
      maxSpin: 1.2,
    },
  },
  pumpkins: {
    label: 'Halloween',
    months: [9],
    particles: {
      kinds: [{ shape: 'pumpkin', color: '--pumpkinSkin', stemColor: '--pumpkinStem', weight: 1 }],
      count: { wide: 32, narrow: 16 },
      radius: { min: 8, max: 14 },
      alpha: { min: 0.7, max: 1 },
      fallSeconds: { min: 14, max: 26 },
      maxDrift: 6,
      sway: { speed: { min: 5, max: 20 }, seconds: 5 },
      maxSpin: 0.8,
    },
  },
} as const satisfies Record<string, SeasonalEffectConfig>;

export type SeasonalEffect = keyof typeof SEASONAL_EFFECTS;

/** Every Seasonal Effect's key, in menu order. */
export const SEASONAL_EFFECT_KEYS = Object.keys(SEASONAL_EFFECTS) as SeasonalEffect[];

/** The Effect Choices that aren't an effect's key: whichever is in season (the default), Halloween, or none. */
export const SEASONAL_CHOICE = 'seasonal';
export const HALLOWEEN_CHOICE = 'halloween';
export const OFF_CHOICE = 'off';

/** The effect the Halloween choice shows, along with the Halloween Accent. It can't be picked without the accent. */
export const HALLOWEEN_EFFECT = 'pumpkins' satisfies SeasonalEffect;

/** What a reader can pick in the effects menu. */
export type EffectChoice = typeof SEASONAL_CHOICE | Exclude<SeasonalEffect, typeof HALLOWEEN_EFFECT> | typeof HALLOWEEN_CHOICE | typeof OFF_CHOICE;

/** The Effect Choice that shows this effect whatever the date. */
function choiceFor(effect: SeasonalEffect): EffectChoice {
  return effect === HALLOWEEN_EFFECT ? HALLOWEEN_CHOICE : effect;
}

/** The effects menu's options, in order. */
export const EFFECT_OPTIONS: readonly { value: EffectChoice; label: string }[] = [
  { value: SEASONAL_CHOICE, label: 'Seasonal' },
  ...SEASONAL_EFFECT_KEYS.map((effect) => ({ value: choiceFor(effect), label: SEASONAL_EFFECTS[effect].label })),
  { value: OFF_CHOICE, label: 'Off' },
];

/** The attribute on `<html>` that switches the accent; `halloween` is its only value. */
export const ACCENT_ATTRIBUTE = 'data-accent';

/** Where the Effect Choice is remembered in `localStorage`. */
export const EFFECT_CHOICE_STORAGE_KEY = 'seasonal-effect-choice';

/** Where the snow toggle, which the effects menu replaced, remembered `on` or `off`. */
const LEGACY_SNOW_STORAGE_KEY = 'snow-choice';

/** The Umami event sent when a reader picks an Effect Choice. */
export const EFFECT_CHANGE_EVENT = 'Effect Change';

function isEffectChoice(value: unknown): value is EffectChoice {
  return EFFECT_OPTIONS.some((option) => option.value === value);
}

/** The Effect Choice remembered in `storage`; snow turned off with the old snow toggle counts as Off. */
export function rememberedEffectChoice(storage: Pick<Storage, 'getItem'>): EffectChoice {
  const remembered = storage.getItem(EFFECT_CHOICE_STORAGE_KEY);
  if (isEffectChoice(remembered)) return remembered;
  if (remembered === null && storage.getItem(LEGACY_SNOW_STORAGE_KEY) === 'off') return OFF_CHOICE;
  return SEASONAL_CHOICE;
}
