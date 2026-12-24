import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { backgroundOf, boxShadowOf, colorOf, resolveColor } from './helpers/computed-style.ts';

const PAGES = ['/', '/about', '/articles/1', '/portfolio', '/uses', '/privacy', '/this-page-does-not-exist'];
const WCAG_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/** Computed colors in `rgb()` form, as `getComputedStyle` reports them. */
const DARK = { background: 'rgb(19, 20, 21)', heading: 'rgb(255, 255, 255)', accentStroke: 'rgb(255, 200, 80)' };
const LIGHT = { background: 'rgb(248, 247, 245)', heading: 'rgb(19, 20, 21)', accentStroke: 'rgb(122, 79, 0)' };

const HALLOWEEN_STROKE = { dark: 'rgb(255, 140, 26)', light: 'rgb(150, 58, 0)' } as const;

async function rootColors(page: Page) {
  return {
    background: await backgroundOf(page.locator('html')),
    heading: await colorOf(page.locator('h1').first()),
    accentStroke: await resolveColor(page, '--accentStroke'),
  };
}

test.describe('Color Scheme', () => {
  for (const colorScheme of ['dark', 'light'] as const) {
    test(`declares the ${colorScheme} scheme so native controls and scrollbars match`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await page.goto('/');
      expect(await page.locator('html').evaluate((el) => getComputedStyle(el).colorScheme)).toBe(colorScheme);
    });
  }

  test('dark is unchanged when the reader prefers dark', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/');
    expect(await rootColors(page)).toEqual(DARK);
  });

  test('light applies when the reader prefers light', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/');
    expect(await rootColors(page)).toEqual(LIGHT);
  });

  test('follows a change of preference without a reload', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/');
    await page.emulateMedia({ colorScheme: 'light' });
    await expect.poll(() => backgroundOf(page.locator('html'))).toBe(LIGHT.background);
  });

  test('the Current Page has an accent edge, so its state does not rely on the yellow fill', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/articles/1');
    const current = page.locator('.top-pagination [aria-current="page"]');
    expect(await boxShadowOf(current)).toContain(`${LIGHT.accentStroke} 0px 0px 0px 1px inset`);
  });

  for (const colorScheme of ['dark', 'light'] as const) {
    for (const path of PAGES) {
      for (const accent of ['normal', 'halloween'] as const) {
        test(`${path} meets WCAG 2.2 AA in the ${colorScheme} scheme with the ${accent} accent`, async ({ page }) => {
          await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
          await page.goto(path, { waitUntil: 'networkidle' });
          // The server sets this on October 31 only; its unit test covers the date
          if (accent === 'halloween') {
            await page.locator('html').evaluate((el) => el.setAttribute('data-accent', 'halloween'));
            await expect.poll(() => resolveColor(page, '--accentStroke')).toBe(HALLOWEEN_STROKE[colorScheme]);
          }
          const { violations } = await new AxeBuilder({ page }).withTags(WCAG_AA).analyze();
          expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target.join(' ')).join(', ')}`)).toEqual([]);
        });
      }
    }
  }
});

test.describe('Reduced motion', () => {
  /** Counts `document.startViewTransition` calls from the first script onward. */
  async function countViewTransitions(page: Page) {
    await page.addInitScript(() => {
      const start = document.startViewTransition?.bind(document);
      if (!start) return;
      (window as unknown as { viewTransitions: number }).viewTransitions = 0;
      document.startViewTransition = ((callback: never) => {
        (window as unknown as { viewTransitions: number }).viewTransitions++;
        return start(callback);
      }) as typeof document.startViewTransition;
    });
  }

  async function navigateByNav(page: Page) {
    // Wait for the client router: a click while SvelteKit is still hydrating is a full page load
    await page.goto('/about', { waitUntil: 'networkidle' });
    await page.locator('header nav').getByRole('link', { name: 'Uses', exact: true }).click();
    await expect(page).toHaveURL(/\/uses$/);
  }

  test('navigation starts a view transition by default', async ({ page }) => {
    await countViewTransitions(page);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await navigateByNav(page);
    const count = await page.evaluate(() => (window as unknown as { viewTransitions?: number }).viewTransitions);
    test.skip(count === undefined, 'This browser has no view transitions');
    expect(count).toBeGreaterThan(0);
  });

  test('navigation starts no view transition and shows no loading indicator', async ({ page }) => {
    await countViewTransitions(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/about', { waitUntil: 'networkidle' });
    await page.evaluate(() => {
      const seen = new MutationObserver(() => {
        if (document.querySelector('.progress, .loader-container')) {
          (window as unknown as { indicatorShown: boolean }).indicatorShown = true;
        }
      });
      seen.observe(document.body, { childList: true, subtree: true });
    });
    await page.locator('header nav').getByRole('link', { name: 'Uses', exact: true }).click();
    await expect(page).toHaveURL(/\/uses$/);

    const { viewTransitions, indicatorShown } = await page.evaluate(
      () => window as unknown as { viewTransitions?: number; indicatorShown?: boolean },
    );
    expect(viewTransitions ?? 0).toBe(0);
    expect(indicatorShown ?? false).toBe(false);
  });

  test('CSS transitions and animations are reduced to an instant', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const link = page.locator('main a').first();
    const durations = await link.evaluate((el) => {
      const cs = getComputedStyle(el);
      const after = getComputedStyle(el, '::after');
      return [cs.transitionDuration, cs.animationDuration, after.transitionDuration];
    });
    for (const duration of durations) expect(Number.parseFloat(duration)).toBeLessThan(0.001);
  });
});
