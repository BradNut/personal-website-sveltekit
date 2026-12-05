/**
 * Browser UI color (`<meta name="theme-color">`) for each Color Scheme; matches the header background
 * (`--headerBackground`: `--darkGrey` in dark, `--sand` in light).
 */
export const THEME_COLOR = {
  dark: '#272727',
  light: '#ebe8e3',
} as const;

/**
 * Page background color; matches the dark `--background` (`--lighterDark`). Shown while an installed app
 * launches. The manifest has no per-scheme colors browsers support, so it uses the default dark scheme.
 */
export const BACKGROUND_COLOR = '#131415';
