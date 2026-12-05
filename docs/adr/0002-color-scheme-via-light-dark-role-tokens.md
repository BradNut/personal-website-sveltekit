# ADR-0002: Color Scheme via `light-dark()` role tokens

**Status:** Accepted (toggle superseded by [ADR-0003](./0003-color-scheme-choice-via-mode-watcher.md))
**Date:** 2026-12-05

## Context

The site was dark only. Issue #154 adds a light Color Scheme that follows the reader's OS setting, and a manual Light / System / Dark toggle is planned as a follow-up. Both schemes must meet WCAG 2.2 AA for text and non-text contrast. Components mixed palette tokens (`--white`, `--shellYellow`, `--lightGrey`) with role tokens (`--background`, `--textColor`), and some hard-coded colors.

## Decision

- Colors have two layers. Palette tokens are defined and used only in `src/styles/global.pcss`. Components use role tokens only (`--headingColor`, `--linkColor`, `--focusRing`, ...). A guard script fails any component that uses a palette token or a literal color. `social-image-card.svelte` is exempt because the social preview image is always dark.
- Each role token is declared as `light-dark(<light>, <dark>)` inside `@supports (color: light-dark(...))`. Outside it, `:root` declares the dark values, which are the default and the fallback for browsers without `light-dark()` (a duplicate declaration can't be the fallback: an unsupported value in a custom property still replaces the earlier one).
- `:root` has `color-scheme: dark`, switched to `light` only by `@media (prefers-color-scheme: light)`. `color-scheme: dark light` would let browsers pick light when the reader states no preference: keyword order is not a preference.
- _Superseded by [ADR-0003](./0003-color-scheme-choice-via-mode-watcher.md):_ the planned toggle sets `color-scheme` on `<html>` through a `data-color-scheme` attribute that `hooks.server.ts` renders from a cookie, with selectors (`:root[data-color-scheme]`) specific enough to beat the media query. It uses no inline script and does not use `mode-watcher`.
- In the light scheme the shell yellow is a fill behind dark text only. A dark amber carries link text, focus outlines and the nav underline, because the yellow is about 1.5:1 on a light background.
- The web manifest stays dark: manifests have no per-scheme colors that browsers support.

## Considered Options

- **`@media (prefers-color-scheme: light)` overriding role tokens.** Matches the issue's wording and needs no fallbacks, but a toggle would have to repeat every light value under an attribute selector and exclude readers who chose Dark on a light OS, leaving each color in three places.
- **Flipping palette tokens per scheme.** Fewer files change, but `--white` would mean dark half the time.
- **`mode-watcher` for the toggle** _(adopted after all in ADR-0003, with our own hashed first-paint script)_**.** It prevents a flash of the wrong scheme with an inline `<head>` script, which the hash-mode Content Security Policy only allows for SvelteKit's own bootstrap script.

## Consequences

- Adding a color to a component means adding or reusing a role token in `global.pcss` with both light and dark values.
- The toggle ticket changes no colors. _(ADR-0003 replaced the cookie, the hook and the `:root[data-color-scheme]` rules with `mode-watcher` and a first-paint script.)_
- Pages rendered from the cookie differ per reader, so any shared HTML cache must not serve one reader's Color Scheme to another.
