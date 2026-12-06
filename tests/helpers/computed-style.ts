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

/** The computed surface (shadow, fill, radius) of a bare element with `className`, e.g. the global `card`. */
export function surfaceOfClass(page: Page, className: string): Promise<{ boxShadow: string; backgroundColor: string; borderRadius: string }> {
  return page.evaluate((name) => {
    const probe = document.createElement('div');
    probe.className = name;
    document.body.appendChild(probe);
    const { boxShadow, backgroundColor, borderRadius } = getComputedStyle(probe);
    probe.remove();
    return { boxShadow, backgroundColor, borderRadius };
  }, className);
}
