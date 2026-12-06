import { expect, test } from '@playwright/test';

test.describe('App shell', () => {
  for (const colorScheme of ['light', 'dark'] as const) {
    test(`a fresh ${colorScheme}-mode visit sets no theme`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await page.goto('/');

      // mode-watcher (the Color Scheme Choice) always writes an empty data-theme; no theme may be set in it
      expect(await page.locator('html').getAttribute('data-theme')).toBeFalsy();
      expect(await page.evaluate(() => localStorage.getItem('theme'))).toBeNull();
    });
  }
});
