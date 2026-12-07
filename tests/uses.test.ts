import { expect, test } from '@playwright/test';
import { backgroundOf, resolveColor } from './helpers/computed-style.ts';
import { registerLayoutNavTests } from './helpers/layout-nav-tests';

const DESK_PHOTO_ALT = 'Clean desk with Samsung monitor and Ducky Keyboard';

test.describe('Uses page', () => {
  test('has expected main heading', async ({ page }) => {
    await page.goto('/uses');
    await expect(page.getByRole('heading', { level: 1, name: '/Uses' })).toBeVisible();
  });

  registerLayoutNavTests({ path: '/uses', activeLink: 'Uses', hoverLink: 'Uses' });

  test('hero image visible with correct alt text', async ({ page }) => {
    await page.goto('/uses');
    await expect(page.getByAltText(DESK_PHOTO_ALT)).toBeVisible();
  });

  test('intro external links are accessible by aria-label-based names', async ({ page }) => {
    await page.goto('/uses');

    // external-link.svelte sets accessible name as: "Open {ariaLabel|title|href} externally"
    await expect(page.getByRole('link', { name: /Open\s+Wes Bos' Website\s+externally/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /Open\s+Wes Bos' Uses Page\s+externally/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /Open\s+Uses\.tech\s+externally/i })).toBeVisible();
  });

  test('uses page sections are accordion triggers', async ({ page }) => {
    await page.goto('/uses');

    const sections = ['Hardware & Accessories', 'Development', 'Privacy Hardware and Software'];

    for (const name of sections) {
      await expect(page.getByRole('button', { name, exact: true })).toBeVisible();
    }
  });

  test('accordion sections can be toggled', async ({ page }) => {
    await page.goto('/uses');

    const devTrigger = page.getByRole('button', { name: 'Development', exact: true });
    const devContent = page.locator('.uses-content').filter({ has: page.locator('#uses-development') });

    // Open by default.
    await expect(devTrigger).toHaveAttribute('aria-expanded', 'true');
    await expect(devContent).toHaveAttribute('data-state', 'open');
    await expect(page.locator('section#uses-development')).toBeVisible();

    // Collapse. The content uses `hidden="until-found"` (content-visibility: hidden),
    // which WebKit still reports as a laid-out box for descendants. Assert the
    // accordion's ARIA/data state rather than pixel visibility so the toggle
    // behavior is verified consistently across engines.
    await devTrigger.click();
    await expect(devTrigger).toHaveAttribute('aria-expanded', 'false');
    await expect(devContent).toHaveAttribute('data-state', 'closed');

    // Expand again.
    await devTrigger.click();
    await expect(devTrigger).toHaveAttribute('aria-expanded', 'true');
    await expect(devContent).toHaveAttribute('data-state', 'open');
  });

  test('sections and subsections render', async ({ page }) => {
    await page.goto('/uses');

    await expect(page.getByRole('heading', { level: 2, name: 'Development' })).toBeVisible();

    // h3 subsections in development.svelte
    const subsections = ['Terminal & Shell Setup', 'Useful System Packages', 'Software', 'Useful Applications', 'Browsers'];
    for (const name of subsections) {
      await expect(page.getByRole('heading', { level: 3, name })).toBeVisible();
    }
  });

  test('a few key external links in Development section are present', async ({ page }) => {
    await page.goto('/uses');

    // Select within the Development section to be robust
    const devSection = page.locator('section#uses-development');
    await expect(devSection).toBeVisible();

    const expectedLinks = [
      /Open\s+Computer Setup Info for Bradley Shellnut\s+externally/i,
      /Open\s+Dotfiles\s+externally/i,
      /Open\s+Ghostty\s+externally/i,
      /Open\s+Starship\s+externally/i,
      /Open\s+ZimFW\s+externally/i,
      /Open\s+Linux Brew\s+externally/i,
      /Open\s+Homebrew\s+externally/i,
      /Open\s+TLDR Man Pages\s+externally/i,
      /Open\s+Trash-CLI\s+externally/i,
      /Open\s+VSCodium\s+externally/i,
      /Open\s+VS Code Extensions\s+externally/i,
      /Open\s+Sublime Text\s+externally/i,
      /Open\s+Sublime Text Extensions\s+externally/i,
      /Open\s+IntelliJ IDEA\s+externally/i,
      /Open\s+IntelliJ Plugins\s+externally/i,
      /Open\s+Bruno\s+externally/i,
      /Open\s+Brave Browser\s+externally/i,
      /Open\s+Firefox\s+externally/i,
    ];

    for (const pattern of expectedLinks) {
      await expect(devSection.getByRole('link', { name: pattern })).toBeVisible();
    }
  });
});

test.describe('Uses page: accordion trigger states', () => {
  test('trigger is transparent and its border turns link-hover on hover', async ({ page }) => {
    await page.goto('/uses');
    const trigger = page.locator('.uses-trigger').first();
    await expect(trigger).toBeVisible();

    const borderOf = () => trigger.evaluate((el) => getComputedStyle(el).borderTopColor);
    expect(await backgroundOf(trigger)).toBe('rgba(0, 0, 0, 0)');
    const accent = await resolveColor(page, '--accentStroke');
    expect(await borderOf()).not.toBe(accent);

    await trigger.hover();
    await expect.poll(borderOf).toBe(accent);
    expect(await backgroundOf(trigger)).toBe('rgba(0, 0, 0, 0)');
  });
});

test.describe('Uses page: desk photo size', () => {
  /** Width of `src/lib/assets/images/Desktop_so_clean.jpg`, the original the browser must not download. */
  const ORIGINAL_WIDTH = 4032;
  const VIEWPORTS = [
    { name: 'phone', viewport: { width: 412, height: 823 }, deviceScaleFactor: 1.75 },
    { name: 'desktop', viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
    { name: 'high-density desktop', viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 },
  ] as const;

  for (const { name, viewport, deviceScaleFactor } of VIEWPORTS) {
    test.describe(name, () => {
      test.use({ viewport, deviceScaleFactor });

      test(`downloads a variant sized for a ${name}, not the original`, async ({ page }) => {
        await page.goto('/uses');
        const photo = page.getByAltText(DESK_PHOTO_ALT);
        await expect(photo).toBeVisible();
        await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);

        // With a srcset, naturalWidth is scaled by the chosen candidate's density, so load the chosen file on its own
        // to read its real pixel width.
        const { fileWidth, neededWidth } = await photo.evaluate(async (img: HTMLImageElement) => {
          const file = new Image();
          file.src = img.currentSrc;
          await file.decode();
          return { fileWidth: file.naturalWidth, neededWidth: img.getBoundingClientRect().width * window.devicePixelRatio };
        });

        expect(fileWidth).toBeLessThan(ORIGINAL_WIDTH);
        // Sharp: at least one image pixel per device pixel. Lean: no more than twice what the screen can show.
        expect(fileWidth).toBeGreaterThanOrEqual(Math.floor(neededWidth));
        expect(fileWidth).toBeLessThanOrEqual(neededWidth * 2);
      });
    });
  }
});
