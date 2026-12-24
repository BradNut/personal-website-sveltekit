import { ACCENT_ATTRIBUTE, EFFECT_CHOICE_STORAGE_KEY, HALLOWEEN_CHOICE } from '#lib/constants/seasonal-effects.ts';

/**
 * Turns the accent orange before anything is drawn for a reader whose Effect Choice is Halloween, so they never see
 * the usual accent first. With reduced motion the choice doesn't count, because the menu to undo it is hidden.
 *
 * A fixed string, like the Color Scheme script (`color-scheme-script.ts`): `vite.config.ts` adds its hash to the
 * Content Security Policy's `script-src`, and the page must carry exactly the same text.
 */
export const HALLOWEEN_ACCENT_SCRIPT = `(function () {
  try {
    if (localStorage.getItem(${JSON.stringify(EFFECT_CHOICE_STORAGE_KEY)}) !== ${JSON.stringify(HALLOWEEN_CHOICE)}) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    document.documentElement.setAttribute(${JSON.stringify(ACCENT_ATTRIBUTE)}, 'halloween');
  } catch (error) {}
})();`;
