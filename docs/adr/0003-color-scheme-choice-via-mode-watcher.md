# ADR-0003: Color Scheme Choice via mode-watcher and a hashed first-paint script

**Status:** Accepted
**Date:** 2026-12-05
**Supersedes:** the toggle section of [ADR-0002](./0002-color-scheme-via-light-dark-role-tokens.md)

## Context

#166 adds a toggle so readers can pick a Color Scheme Choice: Light, Dark or System. The choice has to apply before the first paint, or a reader who chose Light sees dark on every page load. The site sends a hash-based Content Security Policy (`csp.mode: 'hash'`), so pages render identically for every reader and their ETags can revalidate, and the home and articles pages are cacheable for 12 hours.

## Decision

- **`mode-watcher` remembers the choice** in `localStorage` (key `color-scheme-choice`) and applies it at runtime (`<ModeWatcher>` in the root layout, `setMode` / `resetMode` from the toggle). It sets `color-scheme` on `<html>`, which the `light-dark()` role tokens from ADR-0002 follow. Its `dark` class is turned off (`darkClassNames={[]}`) because nothing uses it.
- **Our own first-paint script replaces mode-watcher's head script** (`disableHeadScriptInjection`). `lib/shared/color-scheme-script.ts` holds it as a fixed string. `vite.config.ts` adds its SHA-256 hash to `script-src`, and `hooks.server.ts` puts the same string into `app.html`, so the page and the policy can't disagree.
- **The script runs at the start of `<body>`**, after the `theme-color` tags in `<head>`, so it can set them as well as `color-scheme` and the `data-color-scheme-choice` attribute that picks the trigger icon.
- **We set `theme-color`, not mode-watcher.** Its `themeColors` option only updates the first `theme-color` tag and only for an explicit Light choice, which is wrong with our two per-scheme tags. The toggle sets both tags on change and again after hydration, which resets them.
- **The control is a Bits UI `DropdownMenu`** in the header outside the `<nav>`, with Light, Dark and System as radio items, styled with plain CSS and role tokens.

## Considered Options

- **A cookie, rendered by the server** (ADR-0002's plan; also the only way to make the toggle work without JavaScript, with radios and `:has()` for an instant switch and a form post to save). Rejected: the HTML would depend on the cookie, so every page response would need `Vary: Cookie`, and the 12-hour cached pages could show a stale choice.
- **mode-watcher's own head script with a nonce**, as its docs describe. Rejected: a per-request nonce makes every page different, which breaks ETag revalidation.
- **Hashing `createInitialModeExpression()`**. Rejected: mode-watcher exports only Svelte files, so `vite.config.ts` can't load it, and the expression is built from `Function.prototype.toString()`, which minification can change.

## Consequences

- Without JavaScript the toggle doesn't open and the site follows the OS setting, as it did before #166.
- Changing the first-paint script changes its hash. That needs no manual step, because the policy is computed from the same string, but the script must stay a fixed string with no per-request values.
- mode-watcher and the first-paint script must agree on the storage key and values (`light`, `dark`, `system`); both read them from `lib/constants/color-scheme.ts`.
