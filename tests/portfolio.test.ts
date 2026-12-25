import { expect, test } from '@playwright/test';
import { expectSizedForScreen, IMAGE_SIZE_VIEWPORTS, measureDownloadedImage, waitForImageLoad } from './helpers/image-size.ts';
import { registerLayoutNavTests } from './helpers/layout-nav-tests';

test.describe('Portfolio page', () => {
  test('has expected main heading', async ({ page }) => {
    await page.goto('/portfolio');
    await expect(page.getByRole('heading', { level: 1, name: 'Portfolio!' })).toBeVisible();
  });

  registerLayoutNavTests({ path: '/portfolio', activeLink: 'Portfolio', hoverLink: 'Uses' });

  test('tabs render and can switch between Personal and Professional', async ({ page }) => {
    await page.goto('/portfolio');

    // Prefer role-based tab selection; fall back to data attribute if role is not present
    const personalTab = page.getByRole('tab', { name: 'Personal' }).or(page.locator('[data-tabs-trigger]', { hasText: 'Personal' }));
    const professionalTab = page.getByRole('tab', { name: 'Professional' }).or(page.locator('[data-tabs-trigger]', { hasText: 'Professional' }));

    await expect(personalTab).toBeVisible();
    await expect(professionalTab).toBeVisible();

    // Personal content visible by default (card heading exists)
    const personalCardHeading = page.locator('.portfolio-picture h2', { hasText: 'Personal Website' }).first();
    await expect(personalCardHeading).toBeVisible();

    // Switch to Professional
    await professionalTab.click();

    // Professional content appears, personal may hide
    const professionalCardHeading = page.locator('.portfolio-picture h2', { hasText: 'Mark Shellnut Architect' }).first();
    await expect(professionalCardHeading).toBeVisible();
  });

  test('personal tab: key cards, images, and external links are accessible', async ({ page }) => {
    await page.goto('/portfolio');

    // Ensure on Personal tab
    const personalTab = page.getByRole('tab', { name: 'Personal' }).or(page.locator('[data-tabs-trigger]', { hasText: 'Personal' }));
    await personalTab.click();

    // Headings (scoped to portfolio cards to avoid strict-mode conflicts)
    await expect(page.locator('.portfolio-picture h2', { hasText: 'Personal Website' }).first()).toBeVisible();
    await expect(page.locator('.portfolio-picture h2', { hasText: 'Wedding Website' }).first()).toBeVisible();
    await expect(page.locator('.portfolio-picture h2', { hasText: 'Old Personal Website' }).first()).toBeVisible();

    // Images by alt text
    await expect(page.getByAltText("Picture of Bradley Shellnut's Personal Website")).toBeVisible();
    await expect(page.getByAltText('Picture of NextJS Wedding Website')).toBeVisible();
    await expect(page.getByAltText('Home Page of the old bradleyshellnut.com website')).toBeVisible();

    // External links (use visible link names)
    await expect(page.getByRole('link', { name: /GitHub repository/i }).first()).toBeVisible();
  });

  test('professional tab: card renders with external link', async ({ page }) => {
    await page.goto('/portfolio');

    const professionalTab = page.getByRole('tab', { name: 'Professional' }).or(page.locator('[data-tabs-trigger]', { hasText: 'Professional' }));
    await professionalTab.click();

    const professionalCard = page
      .locator('.portfolio')
      .filter({ has: page.locator('.portfolio-picture h2', { hasText: 'Mark Shellnut Architect' }) })
      .first();

    await expect(professionalCard).toBeVisible();
    // Accessible name derived from aria-label in external-link.svelte
    await expect(professionalCard.getByRole('link', { name: /Open\s+View Mark Shellnut Architect\s+externally/i })).toBeVisible();
  });
});

const LEAD_SCREENSHOT_ALT = "Picture of Bradley Shellnut's Personal Website";

test.describe('Portfolio page: credits', () => {
  test('only the Personal Website card lists credits, with linked sources', async ({ page }) => {
    await page.goto('/portfolio');
    const heading = page.getByRole('heading', { level: 3, name: 'Credits:' });
    await expect(heading).toHaveCount(1);

    const credits = page
      .locator('.portfolio')
      .filter({ has: page.getByRole('heading', { level: 2, name: 'Personal Website', exact: true }) })
      .locator('section')
      .filter({ has: heading });
    await expect(credits.getByRole('listitem')).toHaveText([
      'Bee, Shell and Nut icons by Freepik from Flaticon',
      'Falling snow adapted from Synology DSM 7.4',
      'Turnip icon from SVG Repo',
    ]);
    await expect(credits.getByRole('link', { name: 'Freepik' })).toHaveAttribute('href', 'https://www.flaticon.com/authors/freepik');
  });
});

test.describe('Portfolio page: screenshots', () => {
  test('the lead screenshot loads first, the others wait until needed', async ({ page }) => {
    await page.goto('/portfolio');
    const screenshots = page.locator('.portfolio-picture img');
    await expect(screenshots.first()).toHaveAccessibleName(LEAD_SCREENSHOT_ALT);
    await expect(screenshots.first()).toHaveAttribute('fetchpriority', 'high');
    await expect(screenshots.first()).toHaveAttribute('loading', 'eager');

    const count = await screenshots.count();
    expect(count).toBeGreaterThan(1);
    for (let index = 1; index < count; index++) {
      await expect(screenshots.nth(index)).toHaveAttribute('loading', 'lazy');
      await expect(screenshots.nth(index)).not.toHaveAttribute('fetchpriority', 'high');
    }
  });

  for (const { name, viewport, deviceScaleFactor } of IMAGE_SIZE_VIEWPORTS) {
    test.describe(name, () => {
      test.use({ viewport, deviceScaleFactor });

      test(`every screenshot keeps its proportions on a ${name}`, async ({ page }) => {
        await page.goto('/portfolio');
        for (const tab of ['Personal', 'Professional']) {
          await page.getByRole('tab', { name: tab }).click();
          const screenshots = page.locator('.portfolio-picture img:visible');
          const count = await screenshots.count();
          expect(count).toBeGreaterThan(0);
          for (let index = 0; index < count; index++) {
            const screenshot = screenshots.nth(index);
            await screenshot.scrollIntoViewIfNeeded();
            await waitForImageLoad(screenshot);
            const { alt, rendered, natural } = await screenshot.evaluate((img: HTMLImageElement) => {
              const box = img.getBoundingClientRect();
              return { alt: img.alt, rendered: box.width / box.height, natural: img.naturalWidth / img.naturalHeight };
            });
            expect(Math.abs(rendered / natural - 1), `${alt}: rendered ${rendered.toFixed(3)}, natural ${natural.toFixed(3)}`).toBeLessThan(0.01);
          }
        }
      });

      test(`downloads a lead screenshot sized for a ${name}`, async ({ page }) => {
        await page.goto('/portfolio');
        expectSizedForScreen(await measureDownloadedImage(page.getByAltText(LEAD_SCREENSHOT_ALT)));
      });
    });
  }
});
