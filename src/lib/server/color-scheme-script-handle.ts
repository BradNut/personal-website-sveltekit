import type { Handle } from '@sveltejs/kit/hooks';
import { COLOR_SCHEME_SCRIPT, COLOR_SCHEME_SCRIPT_PLACEHOLDER } from '#lib/shared/color-scheme-script.ts';

/** Puts the Color Scheme first-paint script into every page; its hash is in the CSP's `script-src`. */
export const handleColorSchemeScript: Handle = ({ event, resolve }) =>
  resolve(event, {
    // A function replacement, so `$&` and friends in the page stay literal
    transformPageChunk: ({ html }) => html.replace(COLOR_SCHEME_SCRIPT_PLACEHOLDER, () => `<script>${COLOR_SCHEME_SCRIPT}</script>`),
  });
