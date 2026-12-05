/** The options a reader can pick in the color scheme toggle (the Color Scheme Choice). */
export const COLOR_SCHEME_CHOICES = {
  light: 'light',
  dark: 'dark',
  system: 'system',
} as const;

export type ColorSchemeChoice = (typeof COLOR_SCHEME_CHOICES)[keyof typeof COLOR_SCHEME_CHOICES];

/**
 * Where the Color Scheme Choice is remembered. `mode-watcher` reads and writes this `localStorage` key
 * (it is passed to `<ModeWatcher modeStorageKey>`), and the first-paint script reads it.
 */
export const COLOR_SCHEME_STORAGE_KEY = 'color-scheme-choice';

/** The attribute on `<html>` holding the Color Scheme Choice, so CSS can show the matching trigger icon. */
export const COLOR_SCHEME_CHOICE_ATTRIBUTE = 'data-color-scheme-choice';

/** The Umami event sent when a reader picks a Color Scheme Choice. */
export const COLOR_SCHEME_CHANGE_EVENT = 'Color Scheme Change';

export function isColorSchemeChoice(value: unknown): value is ColorSchemeChoice {
  return Object.values<unknown>(COLOR_SCHEME_CHOICES).includes(value);
}
