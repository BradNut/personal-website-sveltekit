import { readFileSync } from 'node:fs';
import postcss, { type Rule } from 'postcss';
import { describe, expect, it } from 'vitest';

/*
 * Checks the accent role tokens in global.pcss against WCAG 2.2 AA on every surface, for the normal accent and the
 * Halloween Accent. "fallback" is a browser without light-dark(), which gets the dark values outside @supports.
 */

type Rgba = [red: number, green: number, blue: number, alpha: number];
type Scheme = 'light' | 'dark' | 'fallback';

const HALLOWEEN_ROOT = ":root[data-accent='halloween']";
const SURFACES = ['--background', '--cardBg', '--headerBackground', '--footerBackground'];
/** Layers accent text sits on, over any surface: highlighted menu options and the portfolio's hovered tabs. */
const OVERLAYS = [null, '--overlaySoft', '--overlayStrong'];

const stylesheet = postcss.parse(readFileSync(new URL('./global.pcss', import.meta.url), 'utf8'));

const inSupports = (rule: Rule) => rule.parent?.type === 'atrule' && (rule.parent as postcss.AtRule).name === 'supports';

/** The custom properties `<html>` ends up with. */
function tokensFor(scheme: Scheme, halloween: boolean): Map<string, string> {
  const tokens = new Map<string, string>();
  // The attribute selector outranks `:root`, so its declarations apply last
  for (const selector of halloween ? [':root', HALLOWEEN_ROOT] : [':root']) {
    stylesheet.walkRules(selector, (rule) => {
      if (scheme === 'fallback' && inSupports(rule)) return;
      rule.walkDecls(/^--/, ({ prop, value }) => void tokens.set(prop, value));
    });
  }
  return tokens;
}

/** Resolves var() and light-dark() down to a literal color. */
function colorOf(value: string, tokens: Map<string, string>, scheme: Scheme): Rgba {
  const variable = /^var\((--[\w-]+)\)$/.exec(value);
  if (variable) return colorOf(tokens.get(variable[1]) ?? `missing ${variable[1]}`, tokens, scheme);
  if (value.startsWith('light-dark(')) {
    const [light, dark] = postcss.list.comma(value.slice('light-dark('.length, -1));
    return colorOf(scheme === 'light' ? light : dark, tokens, scheme);
  }
  const hex = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(value);
  if (hex) return [Number.parseInt(hex[1], 16), Number.parseInt(hex[2], 16), Number.parseInt(hex[3], 16), 1];
  const rgba = /^rgba\((\d+), (\d+), (\d+), ([\d.]+)\)$/.exec(value);
  if (rgba) return [Number(rgba[1]), Number(rgba[2]), Number(rgba[3]), Number(rgba[4])];
  throw new Error(`Not a color: ${value}`);
}

function over([r, g, b, alpha]: Rgba, below: Rgba): Rgba {
  const mix = (top: number, bottom: number) => top * alpha + bottom * (1 - alpha);
  return [mix(r, below[0]), mix(g, below[1]), mix(b, below[2]), 1];
}

/** WCAG relative luminance. */
function luminance([r, g, b]: Rgba): number {
  const [red, green, blue] = [r, g, b].map((channel) => {
    const share = channel / 255;
    return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(a: Rgba, b: Rgba): number {
  const [lighter, darker] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (lighter + 0.05) / (darker + 0.05);
}

describe('contrast', () => {
  it('matches known WCAG ratios', () => {
    expect(contrast([0, 0, 0, 1], [255, 255, 255, 1])).toBeCloseTo(21);
    expect(contrast([118, 118, 118, 1], [255, 255, 255, 1])).toBeCloseTo(4.54, 2);
  });
});

describe('the Halloween Accent', () => {
  it.each(['light', 'dark', 'fallback'] as const)('changes every accent role in the %s scheme', (scheme) => {
    const normal = tokensFor(scheme, false);
    const halloween = tokensFor(scheme, true);
    for (const role of ['--accentFill', '--accentStroke', '--focusRing', '--onAccentFill']) {
      expect(halloween.get(role), role).not.toBe(normal.get(role));
    }
  });
});

describe.each([
  ['normal accent', false],
  ['Halloween Accent', true],
])('the %s', (_, halloween) => {
  describe.each(['light', 'dark', 'fallback'] as const)('in the %s scheme', (scheme) => {
    const tokens = tokensFor(scheme, halloween);
    const color = (role: string) => colorOf(`var(${role})`, tokens, scheme);

    it('has readable text on the accent fill (4.5:1)', () => {
      expect(contrast(color('--onAccentFill'), color('--accentFill'))).toBeGreaterThanOrEqual(4.5);
    });

    for (const surface of SURFACES) {
      for (const overlay of OVERLAYS) {
        it(`shows on ${surface}${overlay ? ` under ${overlay}` : ''}: text 4.5:1, focus ring 3:1`, () => {
          const behind = overlay ? over(color(overlay), color(surface)) : color(surface);
          expect(contrast(color('--accentStroke'), behind)).toBeGreaterThanOrEqual(4.5);
          expect(contrast(color('--focusRing'), behind)).toBeGreaterThanOrEqual(3);
        });
      }
    }
  });
});
