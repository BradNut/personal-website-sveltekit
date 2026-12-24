import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { activeSeasonalEffect, seasonDate } from '../src/lib/shared/seasonal-effect.ts';
import { E2E_SEASON_DATE } from './helpers/e2e-env.ts';

const WCAG_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const STORAGE_KEY = 'seasonal-effect-choice';

/** The effect in season on the date the e2e app server is pinned to. */
const IN_SEASON = activeSeasonalEffect(seasonDate(E2E_SEASON_DATE));

type Label = 'Seasonal' | 'Snow' | 'Autumn leaves' | 'Off';

const trigger = (page: Page) => page.locator('header').getByRole('button', { name: /^Effects: / });
const field = (page: Page) => page.locator('canvas.particle-field');
const storedChoice = (page: Page) => page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY);

/** Opens the effects menu and picks an Effect Choice by its visible label. */
async function choose(page: Page, label: Label) {
  await trigger(page).click();
  await page.getByRole('menuitemradio', { name: label }).click();
  await expect(page.getByRole('menu')).toBeHidden();
}

async function expectRunning(page: Page, effect: string) {
  await expect(field(page)).toHaveCount(1);
  await expect(field(page)).toHaveAttribute('data-effect', effect);
  // The class is added once the animation starts, after the browser goes idle
  await expect(field(page)).toHaveClass(/\brunning\b/);
}

/** Serves pages as the server renders them between seasons: its date is fixed when it's built. */
async function betweenSeasons(page: Page) {
  await page.route('**/about', async (route) => {
    const response = await route.fetch();
    const html = await response.text();
    const offSeason = html.replace(/seasonalEffect:"\w+"/, 'seasonalEffect:null').replace(/<canvas class="particle-field.*?<\/canvas>/, '');
    expect(offSeason).toContain('seasonalEffect:null');
    await route.fulfill({ response, body: offSeason });
  });
}

/** Whether anything is drawn on the canvas. */
const hasDrawing = (page: Page) =>
  field(page).evaluate((canvas: HTMLCanvasElement) => {
    const pixels = canvas.getContext('2d')?.getImageData(0, 0, canvas.width, canvas.height).data ?? [];
    return pixels.some((value) => value > 0);
  });

test.describe('Seasonal effects', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    // Wait for hydration: the menu only works once the client has loaded
    await page.goto('/about', { waitUntil: 'networkidle' });
  });

  test('the effect in season shows by default', async ({ page }) => {
    await expect(trigger(page)).toHaveAccessibleName('Effects: Seasonal');
    if (!IN_SEASON) return expect(field(page)).toHaveCount(0);
    await expectRunning(page, IN_SEASON);
    await expect(field(page)).toHaveAttribute('aria-hidden', 'true');
  });

  test('the menu lists every choice with only Seasonal checked, outside the nav', async ({ page }) => {
    await expect(page.locator('nav').getByRole('button')).toHaveCount(0);
    await trigger(page).click();
    await expect(page.getByRole('menuitemradio')).toHaveText(['Seasonal', 'Snow', 'Autumn leaves', 'Off']);
    await expect(page.getByRole('menuitemradio', { checked: true })).toHaveText(['Seasonal']);
  });

  test('picking another choice moves the check to it', async ({ page }) => {
    await choose(page, 'Autumn leaves');
    await expect(trigger(page)).toHaveAccessibleName('Effects: Autumn leaves');
    await trigger(page).click();
    await expect(page.getByRole('menuitemradio', { checked: true })).toHaveText(['Autumn leaves']);
  });

  for (const [label, effect] of [
    ['Snow', 'snow'],
    ['Autumn leaves', 'leaves'],
  ] as const) {
    test(`${label} shows whatever the date, lets clicks through and survives a reload`, async ({ page }) => {
      await choose(page, label);
      await expectRunning(page, effect);
      await expect.poll(() => hasDrawing(page)).toBe(true);
      expect(await storedChoice(page)).toBe(effect);

      await page.reload({ waitUntil: 'networkidle' });
      await expect(trigger(page)).toHaveAccessibleName(`Effects: ${label}`);
      await expectRunning(page, effect);

      expect(await field(page).evaluate((el) => getComputedStyle(el).pointerEvents)).toBe('none');
      // A click on a link under the canvas would fail if the canvas caught it
      await page.locator('footer').getByRole('link', { name: 'Uses' }).click();
      await expect(page).toHaveURL(/\/uses$/);
      await expectRunning(page, effect);
    });
  }

  test('Off stops every effect and is remembered on the next load', async ({ page }) => {
    await choose(page, 'Off');
    await expect(field(page)).toHaveCount(0);
    expect(await storedChoice(page)).toBe('off');

    await page.reload({ waitUntil: 'networkidle' });
    await expect(trigger(page)).toHaveAccessibleName('Effects: Off');
    await expect(field(page)).toHaveCount(0);
  });

  test('Seasonal brings the effect in season back after Off', async ({ page }) => {
    await choose(page, 'Off');
    await choose(page, 'Seasonal');
    if (IN_SEASON) await expectRunning(page, IN_SEASON);
    expect(await storedChoice(page)).toBe('seasonal');
  });

  test('snow turned off with the old toggle comes back as Off', async ({ page }) => {
    await page.evaluate(() => localStorage.setItem('snow-choice', 'off'));
    await page.reload({ waitUntil: 'networkidle' });
    await expect(trigger(page)).toHaveAccessibleName('Effects: Off');
    await expect(field(page)).toHaveCount(0);
  });

  test('an unknown remembered value falls back to Seasonal', async ({ page }) => {
    await page.evaluate((key) => localStorage.setItem(key, 'sideways'), STORAGE_KEY);
    await page.reload({ waitUntil: 'networkidle' });
    await expect(trigger(page)).toHaveAccessibleName('Effects: Seasonal');
  });

  test('works with the keyboard', async ({ page }) => {
    await trigger(page).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('menuitemradio', { name: 'Seasonal' })).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await expect(page.getByRole('menuitemradio', { name: 'Autumn leaves' })).toBeFocused();
    await page.keyboard.press('Enter');

    await expect(page.getByRole('menu')).toBeHidden();
    await expect(trigger(page)).toBeFocused();
    await expect(trigger(page)).toHaveAccessibleName('Effects: Autumn leaves');
  });

  test('reduced motion shows no effect and hides the menu, even when it changes after load', async ({ page }) => {
    await choose(page, 'Snow');
    await expect(field(page)).toHaveCount(1);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(field(page)).toHaveCount(0);
    await expect(trigger(page)).toBeHidden();

    await page.reload({ waitUntil: 'networkidle' });
    await expect(field(page)).toHaveCount(0);
    await expect(trigger(page)).toBeHidden();
  });

  test('sends an Effect Change event with the choice', async ({ page }) => {
    await page.addInitScript(() => {
      const calls: unknown[] = [];
      Object.defineProperty(window, 'umami', { value: { track: (...args: unknown[]) => calls.push(args) } });
      Object.defineProperty(window, 'umamiCalls', { value: calls });
    });
    await page.reload({ waitUntil: 'networkidle' });
    await choose(page, 'Off');

    expect(await page.evaluate(() => (window as unknown as { umamiCalls: unknown[] }).umamiCalls)).toEqual([['Effect Change', { effect: 'off' }]]);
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

test.describe('Between seasons', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await betweenSeasons(page);
    await page.goto('/about', { waitUntil: 'networkidle' });
  });

  test('Seasonal shows nothing and the menu still works', async ({ page }) => {
    await expect(trigger(page)).toHaveAccessibleName('Effects: Seasonal');
    await expect(field(page)).toHaveCount(0);

    await choose(page, 'Autumn leaves');
    await expectRunning(page, 'leaves');
    await choose(page, 'Seasonal');
    await expect(field(page)).toHaveCount(0);
  });
});

test('the server renders the effects menu button, so hydration never shifts the header', async ({ request }) => {
  expect(await (await request.get('/about')).text()).toContain('aria-label="Effects: Seasonal"');
});
