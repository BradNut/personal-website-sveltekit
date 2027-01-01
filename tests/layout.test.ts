import { type APIRequestContext, expect, type Page, test } from '@playwright/test';
import { FAKE_WALLABAG } from './helpers/fake-services/fixture.ts';
import { ACTIVE_CLASS, expectOnlyCurrentHeaderLink, FOOTER_NAV, HEADER_NAV, HOME_URL } from './helpers/layout-nav-tests.ts';

interface WebAppManifest {
  theme_color: string;
  icons: { src: string; type: string }[];
}

/** Asserts the URL responds 200 with one of the given media types (ignoring any `; charset` suffix). */
async function expectServed(request: APIRequestContext, url: URL, contentTypes: string[]) {
  const response = await request.get(url.href);
  expect(response.status(), url.pathname).toBe(200);
  const mediaType = response.headers()['content-type']?.split(';')[0].trim();
  expect(contentTypes, url.pathname).toContain(mediaType);
}

test.describe('Layout head', () => {
  test('sets one theme-color per Color Scheme with the name attribute browsers read', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('meta[name="theme-color"]')).toHaveCount(2);
    await expect(page.locator('meta[name="theme-color"][media="(prefers-color-scheme: dark)"]')).toHaveAttribute('content', '#272727');
    await expect(page.locator('meta[name="theme-color"][media="(prefers-color-scheme: light)"]')).toHaveAttribute('content', '#ebe8e3');
    await expect(page.locator('meta[property="theme-color"]')).toHaveCount(0);
  });

  test('sets an initial scale on the viewport', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('meta[name="viewport"]')).toHaveAttribute('content', 'width=device-width, initial-scale=1');
  });

  test('links the favicon, an apple-touch-icon and the manifest', async ({ page, request }) => {
    await page.goto('/');
    const head = page.locator('head');

    const links = [
      { selector: 'link[rel="icon"][type="image/svg+xml"]', contentTypes: ['image/svg+xml'] },
      { selector: 'link[rel="icon"][type="image/png"]', contentTypes: ['image/png'] },
      { selector: 'link[rel="apple-touch-icon"][sizes="180x180"]', contentTypes: ['image/png'] },
      { selector: 'link[rel="manifest"]', contentTypes: ['application/manifest+json'] },
    ];

    for (const { selector, contentTypes } of links) {
      await expect(head.locator(selector)).toHaveCount(1);
      const href = (await head.locator(selector).getAttribute('href')) ?? '';
      await expectServed(request, new URL(href, page.url()), contentTypes);
    }
  });

  test('serves every icon the manifest lists, and its theme color matches the dark page', async ({ page, request }) => {
    await page.goto('/');
    const manifestHref = (await page.locator('head link[rel="manifest"]').getAttribute('href')) ?? '';
    const manifestUrl = new URL(manifestHref, page.url());
    const manifest: WebAppManifest = await (await request.get(manifestUrl.href)).json();

    // The manifest has no per-scheme colors, so it follows the default dark Color Scheme
    await expect(page.locator('meta[name="theme-color"][media="(prefers-color-scheme: dark)"]')).toHaveAttribute('content', manifest.theme_color);
    expect(manifest.icons.length).toBeGreaterThan(0);
    for (const icon of manifest.icons) {
      await expectServed(request, new URL(icon.src, manifestUrl), [icon.type]);
    }
  });

  test('loads the analytics script in a production build', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('head script[data-website-id="test-umami-id"]')).toHaveAttribute('src', 'https://umami.test/script.js');
  });
});

test.describe('Skip link', () => {
  /** WebKit only tabs to links when the platform setting is on, so use Alt+Tab there. */
  const tabKey = (browserName: string) => (browserName === 'webkit' ? 'Alt+Tab' : 'Tab');

  test('is the first thing Tab reaches and moves focus to the main content', async ({ page, browserName }) => {
    const tab = tabKey(browserName);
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

  test('stays hidden after a mouse click on the page', async ({ page }) => {
    await page.goto('/about');
    await page.locator('main').click();
    await expect(page.getByRole('link', { name: 'Skip to content' })).not.toBeInViewport();
  });

  // Wide headers have room between the logo and the nav, so the link shows there without moving anything;
  // narrower ones don't (the gap depends on the nav's width), so it shows as a row above the logo and nav.
  const headerParts = ['header .logo-link', `${HEADER_NAV} a`, 'header .controls button'];

  async function boxesOf(page: Page, selectors: string[]) {
    return page.evaluate(
      (selectorList) =>
        selectorList.flatMap((selector) =>
          [...document.querySelectorAll(selector)].map((el) => {
            const { left, top, right, bottom } = el.getBoundingClientRect();
            return { selector, left, top, right, bottom };
          }),
        ),
      selectors,
    );
  }

  for (const width of [1440, 1201, 1200, 1101, 1100, 1050, 1001, 1000, 800, 701, 700, 375, 320] as const) {
    test(`at ${width}px wide the focused link covers none of the header`, async ({ page, browserName }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/');

      const skipLink = page.getByRole('link', { name: 'Skip to content' });
      await expect(skipLink).not.toBeInViewport();
      const before = await boxesOf(page, headerParts);
      await page.keyboard.press(tabKey(browserName));
      await expect(skipLink).toBeFocused();
      await expect(skipLink).toBeInViewport({ ratio: 1 });

      // The focus ring counts too: grow the link's box by the outline drawn around it
      const link = await skipLink.evaluate((el) => {
        const { left, top, right, bottom } = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        const ring = Number.parseFloat(style.outlineWidth) + Number.parseFloat(style.outlineOffset);
        return { left: left - ring, top: top - ring, right: right + ring, bottom: bottom + ring };
      });
      const after = await boxesOf(page, headerParts);
      expect(after.length).toBeGreaterThan(0);
      for (const part of after) {
        const overlaps = link.left < part.right && link.right > part.left && link.top < part.bottom && link.bottom > part.top;
        expect(overlaps, `${part.selector} at ${JSON.stringify(part)}`).toBe(false);
      }

      if (width > 1200) expect(after, 'the header must not move when the link shows').toEqual(before);
    });
  }
});

test.describe('Articles navigation', () => {
  test('stays active on every page of the article list', async ({ page }) => {
    // Precondition: the fake Wallabag fixture must publish a second page for this test to mean anything.
    expect(FAKE_WALLABAG.publishedPages).toBeGreaterThanOrEqual(2);

    for (const path of ['/articles/1', '/articles/2']) {
      await page.goto(path);
      const headerLink = page.locator(HEADER_NAV).getByRole('link', { name: 'Articles', exact: true });
      await expect(headerLink).toHaveClass(ACTIVE_CLASS);
      await expectOnlyCurrentHeaderLink(page, 'Articles');

      const footerLink = page.locator(FOOTER_NAV).getByRole('link', { name: 'Favorite Articles', exact: true });
      await expect(footerLink).toHaveClass(ACTIVE_CLASS);
    }
  });

  for (const width of [320, 375, 700] as const) {
    test(`all header links fit a ${width}px-wide screen without sideways scrolling`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/about');

      for (const link of await page.locator(HEADER_NAV).getByRole('link').all()) {
        await expect(link).toBeInViewport({ ratio: 1 });
      }
      const overflows = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
      expect(overflows).toBe(false);

      // The header stacks: the nav sits below the logo rather than squeezed beside it.
      const logo = await page.locator('header > *').first().boundingBox();
      const nav = await page.locator(HEADER_NAV).boundingBox();
      expect(nav && logo && nav.y >= logo.y + logo.height).toBe(true);
    });
  }

  test('links straight to the first page of the article list', async ({ page }) => {
    await page.goto('/about');
    await expect(page.locator(HEADER_NAV).getByRole('link', { name: 'Articles', exact: true })).toHaveAttribute('href', '/articles/1');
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
    await expect(page).toHaveURL(HOME_URL);
  });

  test('has a document title naming the error', async ({ page }) => {
    await page.goto('/this-page-does-not-exist');
    await expect(page).toHaveTitle('Sorry page not found! 🤷🏼 | Bradley Shellnut');
    await expect(page.locator('head title')).toHaveCount(1);
  });
});
