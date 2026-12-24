import { expect, type Page, test } from '@playwright/test';
import { SNOW_CHOICES, SNOW_STORAGE_KEY } from '../src/lib/constants/snow.ts';
import { isSnowSeason } from '../src/lib/shared/snow-season.ts';

// The server decides the Snow Season from its own clock, the same machine's as this runner's.
const inSeason = isSnowSeason(new Date());

const toggle = (page: Page) => page.locator('header').getByRole('button', { name: 'Snow' });
const snow = (page: Page) => page.locator('canvas.snow-field');
const storedChoice = (page: Page) => page.evaluate((key) => localStorage.getItem(key), SNOW_STORAGE_KEY);

test.describe('Snow out of season', () => {
  test.skip(inSeason, 'Only runs from March to October');

  test('shows no snow and no toggle', async ({ page }) => {
    await page.goto('/about', { waitUntil: 'networkidle' });
    await expect(toggle(page)).toHaveCount(0);
    await expect(snow(page)).toHaveCount(0);
  });
});

test.describe('Snow in season', () => {
  test.skip(!inSeason, 'Only runs from November to February');

  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    // Wait for hydration: the toggle only works once the client has loaded
    await page.goto('/about', { waitUntil: 'networkidle' });
  });

  test('falls by default with the header toggle pressed', async ({ page }) => {
    await expect(toggle(page)).toBeVisible();
    await expect(toggle(page)).toHaveAttribute('aria-pressed', 'true');
    await expect(snow(page)).toHaveAttribute('aria-hidden', 'true');
    // The class is added once the animation starts, after the browser goes idle
    await expect(snow(page)).toHaveClass(/\brunning\b/);
    await expect(page.locator('nav').getByRole('button', { name: 'Snow' })).toHaveCount(0);
  });

  test('lets clicks through to the page under it', async ({ page }) => {
    await expect(snow(page)).toHaveClass(/\brunning\b/);
    expect(await snow(page).evaluate((el) => getComputedStyle(el).pointerEvents)).toBe('none');
    // A click on a link under the snow would fail if the canvas caught it
    await page.locator('footer').getByRole('link', { name: 'Uses' }).click();
    await expect(page).toHaveURL(/\/uses$/);
  });

  test('turning it off stops the snow and is remembered on the next load', async ({ page }) => {
    await toggle(page).click();
    await expect(toggle(page)).toHaveAttribute('aria-pressed', 'false');
    await expect(snow(page)).toHaveCount(0);
    expect(await storedChoice(page)).toBe(SNOW_CHOICES.off);

    await page.reload({ waitUntil: 'networkidle' });
    await expect(toggle(page)).toHaveAttribute('aria-pressed', 'false');
    await expect(snow(page)).toHaveCount(0);
  });

  test('turning it back on starts the snow again', async ({ page }) => {
    await toggle(page).click();
    await expect(snow(page)).toHaveCount(0);
    await toggle(page).click();
    await expect(toggle(page)).toHaveAttribute('aria-pressed', 'true');
    await expect(snow(page)).toHaveClass(/\brunning\b/);
    expect(await storedChoice(page)).toBe(SNOW_CHOICES.on);
  });

  test('works with the keyboard', async ({ page }) => {
    await toggle(page).focus();
    await page.keyboard.press('Enter');
    await expect(toggle(page)).toHaveAttribute('aria-pressed', 'false');
    await page.keyboard.press('Space');
    await expect(toggle(page)).toHaveAttribute('aria-pressed', 'true');
  });

  test('an unknown remembered value falls back to on', async ({ page }) => {
    await page.evaluate((key) => localStorage.setItem(key, 'sideways'), SNOW_STORAGE_KEY);
    await page.reload({ waitUntil: 'networkidle' });
    await expect(toggle(page)).toHaveAttribute('aria-pressed', 'true');
    await expect(snow(page)).toHaveClass(/\brunning\b/);
  });

  test('reduced motion shows no snow and hides the toggle, even when it changes after load', async ({ page }) => {
    await expect(snow(page)).toHaveCount(1);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(snow(page)).toHaveCount(0);
    await expect(toggle(page)).toBeHidden();

    await page.reload({ waitUntil: 'networkidle' });
    await expect(snow(page)).toHaveCount(0);
    await expect(toggle(page)).toBeHidden();
  });
});
