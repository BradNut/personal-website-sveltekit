import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { COLOR_SCHEME_STORAGE_KEY } from '../src/lib/constants/color-scheme.ts';
import { scriptHash } from '../src/lib/constants/csp-directives.ts';
import { THEME_COLOR } from '../src/lib/constants/theme.ts';
import { COLOR_SCHEME_SCRIPT } from '../src/lib/shared/color-scheme-script.ts';
import { backgroundOf } from './helpers/computed-style.ts';

const BACKGROUND = { dark: 'rgb(19, 20, 21)', light: 'rgb(248, 247, 245)' } as const;
const WCAG_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

const trigger = (page: Page) => page.getByRole('button', { name: /^Color scheme: / });
const html = (page: Page) => page.locator('html');

/** Opens the menu and picks a Color Scheme Choice by its visible label. */
async function choose(page: Page, label: 'Light' | 'Dark' | 'System') {
  await trigger(page).click();
  await page.getByRole('menuitemradio', { name: label }).click();
  await expect(page.getByRole('menu')).toBeHidden();
}

/** Both theme-color tags' content, dark-media tag first. */
function themeColors(page: Page) {
  return page.locator('meta[name="theme-color"]').evaluateAll((metas) => metas.map((meta) => meta.getAttribute('content')));
}

test.describe('Color scheme toggle', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
    // Wait for hydration: the menu only opens once the client has loaded
    await page.goto('/about', { waitUntil: 'networkidle' });
  });

  test('sits in the header outside the nav and starts on System', async ({ page }) => {
    await expect(page.locator('header').getByRole('button', { name: 'Color scheme: System' })).toBeVisible();
    await expect(page.locator('nav').getByRole('button')).toHaveCount(0);
    await expect(trigger(page).locator('.color-scheme-icon:visible')).toHaveAttribute('data-choice', 'system');
  });

  test('lists Light, Dark and System as radio items with System checked', async ({ page }) => {
    await trigger(page).click();
    const items = page.getByRole('menuitemradio');
    await expect(items).toHaveText(['Light', 'Dark', 'System']);
    await expect(page.getByRole('menuitemradio', { name: 'System' })).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByRole('menuitemradio', { name: 'Light' })).toHaveAttribute('aria-checked', 'false');
  });

  test('choosing Dark on a light OS switches the page, trigger and browser bar to dark', async ({ page }) => {
    await choose(page, 'Dark');

    await expect.poll(() => backgroundOf(html(page))).toBe(BACKGROUND.dark);
    await expect(trigger(page)).toHaveAccessibleName('Color scheme: Dark');
    await expect(trigger(page).locator('.color-scheme-icon:visible')).toHaveAttribute('data-choice', 'dark');
    expect(await themeColors(page)).toEqual([THEME_COLOR.dark, THEME_COLOR.dark]);
    expect(await page.evaluate((key) => localStorage.getItem(key), COLOR_SCHEME_STORAGE_KEY)).toBe('dark');
  });

  test('the choice applies on the first paint of the next page load, before any app code runs', async ({ page }) => {
    await choose(page, 'Dark');
    // Block the app's own JavaScript: only the inline first-paint script can set the scheme now
    await page.route(/\/_app\/immutable\/.*\.js$/, (route) => route.abort());
    await page.reload();

    expect(await backgroundOf(html(page))).toBe(BACKGROUND.dark);
    await expect(html(page)).toHaveAttribute('data-color-scheme-choice', 'dark');
    await expect(trigger(page).locator('.color-scheme-icon:visible')).toHaveAttribute('data-choice', 'dark');
    expect(await themeColors(page)).toEqual([THEME_COLOR.dark, THEME_COLOR.dark]);
  });

  test('the browser bar keeps the chosen color once the app has hydrated', async ({ page }) => {
    await choose(page, 'Dark');
    await page.reload({ waitUntil: 'networkidle' });

    await expect.poll(() => themeColors(page)).toEqual([THEME_COLOR.dark, THEME_COLOR.dark]);
  });

  test('the choice survives client-side navigation and a reload', async ({ page }) => {
    await choose(page, 'Dark');
    await page.locator('header nav').getByRole('link', { name: 'Uses', exact: true }).click();
    await expect(page).toHaveURL(/\/uses$/);
    expect(await backgroundOf(html(page))).toBe(BACKGROUND.dark);

    await page.reload({ waitUntil: 'networkidle' });
    expect(await backgroundOf(html(page))).toBe(BACKGROUND.dark);
    await expect(trigger(page)).toHaveAccessibleName('Color scheme: Dark');
  });

  test('choosing System goes back to following the OS and restores both theme-colors', async ({ page }) => {
    await choose(page, 'Dark');
    await choose(page, 'System');

    await expect.poll(() => backgroundOf(html(page))).toBe(BACKGROUND.light);
    await expect(trigger(page)).toHaveAccessibleName('Color scheme: System');
    expect(await themeColors(page)).toEqual([THEME_COLOR.dark, THEME_COLOR.light]);

    await page.emulateMedia({ colorScheme: 'dark' });
    await expect.poll(() => backgroundOf(html(page))).toBe(BACKGROUND.dark);
  });

  test('works from the keyboard', async ({ page }) => {
    await trigger(page).focus();
    await page.keyboard.press('Enter');
    // Opening from the keyboard focuses Light, the first item; move down to Dark and pick it
    await expect(page.getByRole('menuitemradio', { name: 'Light' })).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(page.getByRole('menuitemradio', { name: 'Dark' })).toBeFocused();
    await page.keyboard.press('Enter');

    await expect(page.getByRole('menu')).toBeHidden();
    await expect(trigger(page)).toBeFocused();
    await expect(trigger(page)).toHaveAccessibleName('Color scheme: Dark');
    await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), COLOR_SCHEME_STORAGE_KEY)).toBe('dark');
  });

  test('sends a Color Scheme Change event with the choice', async ({ page }) => {
    await page.addInitScript(() => {
      const calls: unknown[] = [];
      Object.defineProperty(window, 'umami', { value: { track: (...args: unknown[]) => calls.push(args) } });
      Object.defineProperty(window, 'umamiCalls', { value: calls });
    });
    await page.reload({ waitUntil: 'networkidle' });
    await choose(page, 'Light');

    expect(await page.evaluate(() => (window as unknown as { umamiCalls: unknown[] }).umamiCalls)).toEqual([
      ['Color Scheme Change', { scheme: 'light' }],
    ]);
  });

  for (const colorScheme of ['dark', 'light'] as const) {
    test(`the open menu meets WCAG 2.2 AA in the ${colorScheme} scheme`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await trigger(page).click();
      await expect(page.getByRole('menu')).toBeVisible();
      const { violations } = await new AxeBuilder({ page }).withTags(WCAG_AA).analyze();
      expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target.join(' ')).join(', ')}`)).toEqual([]);
    });
  }
});

test.describe('Color scheme first-paint script', () => {
  test('is in the page exactly as hashed, and the policy allows that hash', async ({ request }) => {
    const response = await request.get('/about');
    const body = await response.text();

    expect(body).toContain(`<script>${COLOR_SCHEME_SCRIPT}</script>`);
    expect(body).not.toContain('%color-scheme-script%');
    expect(response.headers()['content-security-policy-report-only']).toContain(`'${scriptHash(COLOR_SCHEME_SCRIPT)}'`);
  });
});
