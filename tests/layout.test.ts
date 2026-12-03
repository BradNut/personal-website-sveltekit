import { expect, test } from '@playwright/test';
import { FAKE_WALLABAG } from './helpers/fake-wallabag/fixture.ts';

const HEADER_NAV = 'nav[aria-label="header navigation"]';
const FOOTER_NAV = 'nav[aria-label="footer navigation"]';

test.describe('Layout head', () => {
  test('sets theme-color with the name attribute browsers read', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#272727');
    await expect(page.locator('meta[property="theme-color"]')).toHaveCount(0);
  });

  test('sets an initial scale on the viewport', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('meta[name="viewport"]')).toHaveAttribute('content', 'width=device-width, initial-scale=1');
  });

  test('loads the analytics script in a production build', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('head script[data-website-id="test-umami-id"]')).toHaveAttribute('src', 'https://umami.test/script.js');
  });
});

test.describe('Skip link', () => {
  test('is the first thing Tab reaches and moves focus to the main content', async ({ page, browserName }) => {
    // WebKit only tabs to links when the platform setting is on, so use Alt+Tab there.
    const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab';
    await page.goto('/about');

    const skipLink = page.getByRole('link', { name: 'Skip to content' });
    await expect(skipLink).not.toBeInViewport();

    await page.keyboard.press(tab);
    await expect(skipLink).toBeFocused();
    await expect(skipLink).toBeInViewport();

    await page.keyboard.press('Enter');
    await expect(page.locator('main')).toBeFocused();

    // The next Tab continues inside the main content, not back in the header.
    await page.keyboard.press(tab);
    const focusedInMain = await page.evaluate(() => document.querySelector('main')?.contains(document.activeElement) ?? false);
    expect(focusedInMain).toBe(true);
  });
});

test.describe('Articles navigation', () => {
  test('stays active on every page of the article list', async ({ page }) => {
    test.skip(FAKE_WALLABAG.publishedPages < 2, 'needs a second page of articles');

    for (const path of ['/articles/1', '/articles/2']) {
      await page.goto(path);
      const headerLink = page.locator(HEADER_NAV).getByRole('link', { name: 'Articles', exact: true });
      await expect(headerLink).toHaveClass(/(^|\s)active(\s|$)/);
      await expect(headerLink).toHaveAttribute('aria-current', 'page');
      await expect(page.locator(`${HEADER_NAV} [aria-current="page"]`)).toHaveCount(1);

      const footerLink = page.locator(FOOTER_NAV).getByRole('link', { name: 'Favorite Articles', exact: true });
      await expect(footerLink).toHaveClass(/(^|\s)active(\s|$)/);
    }
  });

  test('goes to the first page of the article list', async ({ page }) => {
    await page.goto('/about');
    await page.locator(HEADER_NAV).getByRole('link', { name: 'Articles', exact: true }).click();
    await expect(page).toHaveURL(/\/articles\/1\/?$/);
  });
});

test.describe('Error page', () => {
  test('explains a missing page and links home', async ({ page }) => {
    const response = await page.goto('/this-page-does-not-exist');
    expect(response?.status()).toBe(404);

    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sorry page not found! 🤷🏼');
    await page.getByRole('link', { name: 'Go back home' }).click();
    await expect(page).toHaveURL(/^https?:\/\/[^/]+\/?$/);
  });
});
