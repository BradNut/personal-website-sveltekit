import { expect, type Page, test } from '@playwright/test';

export const HEADER_NAV = 'nav[aria-label="header navigation"]';
export const FOOTER_NAV = 'footer nav[aria-label="footer navigation"]';
/** A nav link styled as the reader's current section. */
export const ACTIVE_CLASS = /(^|\s)active(\s|$)/;
/** The site root only: `/\/?$/` would match every URL, so the assertion would pass before navigating. */
export const HOME_URL = /^https?:\/\/[^/]+\/?$/;
const NAV_AREAS = [HEADER_NAV, FOOTER_NAV];

const HEADER_ROUTES = [
  { name: 'Home', url: HOME_URL },
  { name: 'About', url: /\/about\/?$/ },
  { name: 'Writing', url: /\/writing\/?$/ },
  // `/articles` redirects to the first page of the article list.
  { name: 'Articles', url: /\/articles(\/\d+)?\/?$/ },
  { name: 'Portfolio', url: /\/portfolio\/?$/ },
  { name: 'Uses', url: /\/uses\/?$/ },
] as const;

// The footer labels the article list "Favorite Articles" instead of "Articles".
const FOOTER_LINKS = [...HEADER_ROUTES.map((r) => r.name).filter((name) => name !== 'Articles'), 'Privacy', 'Favorite Articles'];

type LayoutNavOptions = {
  /** Route the tests start on, e.g. '/about'. */
  path: string;
  /** Header link that should carry the `active` class on this page. */
  activeLink: (typeof HEADER_ROUTES)[number]['name'];
  /** Header/footer link used for the hover-color check. */
  hoverLink: string;
};

function resolveCssColor(page: Page, value: string): Promise<string> {
  return page.evaluate((cssValue) => {
    const probe = document.createElement('div');
    probe.style.color = cssValue;
    document.body.appendChild(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  }, value);
}

/**
 * Opens `path` and waits until the client router has loaded. In WebKit, a click that lands while
 * SvelteKit is still hydrating can be dropped, so the URL never changes.
 */
async function gotoHydrated(page: Page, path: string) {
  await page.goto(path, { waitUntil: 'networkidle' });
}

async function clickFooterLink(page: Page, name: string) {
  const link = page.getByRole('navigation', { name: 'footer navigation' }).getByRole('link', { name, exact: true });
  await link.scrollIntoViewIfNeeded();
  await link.click();
}

/** Asserts `name` is the one header link exposed to assistive tech as the current page. */
export async function expectOnlyCurrentHeaderLink(page: Page, name: string) {
  await expect(page.locator(HEADER_NAV).getByRole('link', { name, exact: true })).toHaveAttribute('aria-current', 'page');
  await expect(page.locator(`${HEADER_NAV} [aria-current="page"]`)).toHaveCount(1);
}

/**
 * Registers the header/footer navigation tests shared by every top-level page.
 * Call inside a `test.describe` block.
 */
export function registerLayoutNavTests({ path, activeLink, hoverLink }: LayoutNavOptions) {
  test('header/footer links hover: color becomes the accent', async ({ page }) => {
    await page.goto(path);
    const accent = await resolveCssColor(page, 'var(--accentStroke)');

    for (const area of NAV_AREAS) {
      const nav = page.locator(area);
      await expect(nav).toBeVisible();

      const link = nav.getByRole('link', { name: hoverLink, exact: true });
      await expect(link).toBeVisible();

      const before = await link.evaluate((el) => getComputedStyle(el).color);
      await link.hover();
      // Wait for color transition to complete (0.2s ease)
      await page.waitForTimeout(300);
      const after = await link.evaluate((el) => getComputedStyle(el).color);

      expect(after).toBe(accent);
      expect(after).not.toBe(before);
    }
  });

  test(`current page (${activeLink}) link is active in header and footer`, async ({ page }) => {
    await page.goto(path);
    const links = NAV_AREAS.map((area) => page.locator(area).getByRole('link', { name: activeLink, exact: true }));
    await Promise.all(links.map((link) => expect(link).toBeVisible()));
    await Promise.all(links.map((link) => expect(link).toHaveClass(ACTIVE_CLASS)));
    await expectOnlyCurrentHeaderLink(page, activeLink);
  });

  test('header navigation shows expected links', async ({ page }) => {
    await page.goto(path);
    const headerNav = page.locator(HEADER_NAV);
    await expect(headerNav).toBeVisible();
    for (const { name } of HEADER_ROUTES) {
      await expect(headerNav.getByRole('link', { name, exact: true })).toBeVisible();
    }
  });

  test(`header navigation links go to correct routes (from ${path})`, async ({ page }) => {
    await gotoHydrated(page, path);
    const headerNav = page.locator(HEADER_NAV);

    // Visit every other page, then return to the starting page.
    const others = HEADER_ROUTES.filter((r) => r.name !== activeLink);
    const start = HEADER_ROUTES.find((r) => r.name === activeLink);
    for (const { name, url } of start ? [...others, start] : others) {
      await headerNav.getByRole('link', { name, exact: true }).click();
      await expect(page).toHaveURL(url);
    }
  });

  test('footer shows expected links', async ({ page }) => {
    await page.goto(path);
    const footerNav = page.getByRole('navigation', { name: 'footer navigation' });
    await expect(footerNav).toBeVisible();
    for (const name of FOOTER_LINKS) {
      await expect(footerNav.getByRole('link', { name, exact: true })).toBeVisible();
    }
  });

  test(`footer navigation links go to correct routes (from ${path})`, async ({ page }) => {
    await gotoHydrated(page, path);

    await clickFooterLink(page, 'Privacy');
    await expect(page).toHaveURL(/\/privacy\/?$/);

    // Favorite Articles may route to /articles or /articles/1
    const fav = page.getByRole('navigation', { name: 'footer navigation' }).getByRole('link', { name: 'Favorite Articles', exact: true });
    await fav.scrollIntoViewIfNeeded();
    const href = await fav.getAttribute('href');
    expect(href).toMatch(/\/articles(\/\d+)?\/?$/);
    if (href) {
      await page.goto(href);
    }
    await expect(page).toHaveURL(/\/articles(\/\d+)?\/?$/, { timeout: 15000 });

    await clickFooterLink(page, 'About');
    await expect(page).toHaveURL(/\/about\/?$/);

    await clickFooterLink(page, 'Home');
    await expect(page).toHaveURL(HOME_URL);
  });
}
