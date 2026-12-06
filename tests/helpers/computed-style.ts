import type { Locator, Page } from '@playwright/test';

/** The computed color a CSS custom property resolves to on `page`, e.g. `resolveColor(page, '--accentStroke')`. */
export function resolveColor(page: Page, variable: string): Promise<string> {
  return page.evaluate((v) => {
    const probe = document.createElement('div');
    probe.style.color = `var(${v})`;
    document.body.appendChild(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  }, variable);
}

/** The element's computed `background-color`. */
export function backgroundOf(locator: Locator): Promise<string> {
  return locator.evaluate((el) => getComputedStyle(el).backgroundColor);
}

/** The computed `background-color` of an element with no fill. */
export const TRANSPARENT = 'rgba(0, 0, 0, 0)';

/** The element's computed text `color`. */
export function colorOf(locator: Locator): Promise<string> {
  return locator.evaluate((el) => getComputedStyle(el).color);
}

/** The element's computed `box-shadow`. */
export function boxShadowOf(locator: Locator): Promise<string> {
  return locator.evaluate((el) => getComputedStyle(el).boxShadow);
}

/** The element's computed `border-radius`. */
export function borderRadiusOf(locator: Locator): Promise<string> {
  return locator.evaluate((el) => getComputedStyle(el).borderRadius);
}

/** The element's computed values for the given CSS properties (kebab-case), e.g. `['padding-top', 'transform']`. */
export function computedStyleOf(locator: Locator, properties: string[]): Promise<Record<string, string>> {
  return locator.evaluate((element, names) => {
    const style = getComputedStyle(element);
    return Object.fromEntries(names.map((name) => [name, style.getPropertyValue(name)]));
  }, properties);
}

/** Computed values for the given CSS properties (kebab-case) on a bare probe `div` with `className` and inline `style`. */
export function computedStyleOfProbe(
  page: Page,
  { className = '', style = '' }: { className?: string; style?: string },
  properties: string[],
): Promise<Record<string, string>> {
  return page.evaluate(
    ({ className, style, names }) => {
      const probe = document.createElement('div');
      probe.className = className;
      probe.style.cssText = style;
      document.body.appendChild(probe);
      const computed = getComputedStyle(probe);
      const values = Object.fromEntries(names.map((name) => [name, computed.getPropertyValue(name)]));
      probe.remove();
      return values;
    },
    { className, style, names: properties },
  );
}

/** The computed surface (shadow, fill, radius) of a bare element with `className`, e.g. the global `card`. */
export async function surfaceOfClass(page: Page, className: string): Promise<{ boxShadow: string; backgroundColor: string; borderRadius: string }> {
  const surface = await computedStyleOfProbe(page, { className }, ['box-shadow', 'background-color', 'border-radius']);
  return { boxShadow: surface['box-shadow'], backgroundColor: surface['background-color'], borderRadius: surface['border-radius'] };
}
