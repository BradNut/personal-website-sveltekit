import { COLOR_SCHEME_CHOICE_ATTRIBUTE, COLOR_SCHEME_STORAGE_KEY } from '#lib/constants/color-scheme.ts';
import { THEME_COLOR } from '#lib/constants/theme.ts';

/** Where `hooks.server.ts` puts the first-paint script in `src/app.html`. */
export const COLOR_SCHEME_SCRIPT_PLACEHOLDER = '%color-scheme-script%';

/**
 * Applies the reader's remembered Color Scheme Choice before anything is drawn, so a reader who chose
 * Light or Dark never sees the other scheme first. It runs at the start of `<body>`, after the
 * `theme-color` tags in `<head>`, so it can set those too.
 *
 * It is a fixed string, never generated per request: `vite.config.ts` adds its SHA-256 hash to the
 * Content Security Policy's `script-src`, and the page must carry exactly the same text. A System
 * choice (or none) leaves everything to CSS. See docs/adr/0003-color-scheme-choice-via-mode-watcher.md.
 */
export const COLOR_SCHEME_SCRIPT = `(function () {
  try {
    var root = document.documentElement;
    var choice = localStorage.getItem(${JSON.stringify(COLOR_SCHEME_STORAGE_KEY)});
    if (choice !== 'light' && choice !== 'dark') choice = 'system';
    root.setAttribute(${JSON.stringify(COLOR_SCHEME_CHOICE_ATTRIBUTE)}, choice);
    if (choice === 'system') return;
    root.style.colorScheme = choice;
    var color = ${JSON.stringify(THEME_COLOR)}[choice];
    document.querySelectorAll('meta[name="theme-color"]').forEach(function (meta) {
      meta.setAttribute('content', color);
    });
  } catch (error) {}
})();`;
