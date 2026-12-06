import { expect, test } from '@playwright/test';
import { backgroundOf, boxShadowOf, resolveColor } from './helpers/computed-style.ts';
import { registerLayoutNavTests } from './helpers/layout-nav-tests';

test.describe('About page', () => {
  test('has expected main heading', async ({ page }) => {
    await page.goto('/about');
    await expect(page.getByRole('heading', { level: 1, name: 'About' })).toBeVisible();
  });

  registerLayoutNavTests({ path: '/about', activeLink: 'About', hoverLink: 'Portfolio' });

  test('tech list hover changes color to the accent', async ({ page }) => {
    await page.goto('/about');
    const techList = page.locator('.tech-list');
    await expect(techList).toBeVisible();

    const accent = await resolveColor(page, '--accentStroke');

    const names = ['Svelte', 'Hono', 'TypeScript', 'Drizzle ORM', 'React', 'Next.js', 'Docker'];
    for (const name of names) {
      const link = techList.locator(`a[title="${name}"]`).first();
      await expect(link).toBeVisible();

      const before = await link.evaluate((el) => getComputedStyle(el as Element).color);
      await link.hover();
      // Wait for color transition to complete (0.2s ease)
      await page.waitForTimeout(300);
      const after = await link.evaluate((el) => getComputedStyle(el as Element).color);

      expect(before).not.toBe(accent);
      expect(after).toBe(accent);
    }
  });

  test('tech list has accessible links for key technologies', async ({ page }) => {
    await page.goto('/about');
    const techList = page.locator('.tech-list');
    await expect(techList).toBeVisible();
    const names = ['Svelte', 'Hono', 'TypeScript', 'Drizzle ORM', 'React', 'Next.js', 'Docker'];
    for (const name of names) {
      const link = techList.locator(`a[title="${name}"]`).first();
      await expect(link).toBeVisible();
      await expect(link).toHaveAccessibleName(new RegExp(name, 'i'));
    }
  });

  test('shows extracurricular learning sources intro', async ({ page }) => {
    await page.goto('/about');
    await expect(page.getByText('Outside of work, I’ve learned from:')).toBeVisible();
  });

  test('renders one compact card per learning source', async ({ page }) => {
    await page.goto('/about');
    const list = page.locator('ul.learning-sources');
    await expect(list).toBeVisible();
    await expect(list.locator('> li.source-card')).toHaveCount(6);
  });

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`learning source cards share the global card surface in ${colorScheme} mode`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await page.goto('/about');
      // A bare global .card, the surface the Favorite Articles cards use
      const surface = await page.evaluate(() => {
        const probe = document.createElement('div');
        probe.className = 'card';
        document.body.appendChild(probe);
        const { boxShadow, backgroundColor, borderRadius } = getComputedStyle(probe);
        probe.remove();
        return { boxShadow, backgroundColor, borderRadius };
      });
      expect(surface.boxShadow).not.toBe('none');

      const cards = page.locator('ul.learning-sources > li.source-card');
      const count = await cards.count();
      expect(count).toBeGreaterThan(0);
      for (let i = 0; i < count; i += 1) {
        const card = cards.nth(i);
        expect(await boxShadowOf(card)).toBe(surface.boxShadow);
        expect(await backgroundOf(card)).toBe(surface.backgroundColor);
        expect(await card.evaluate((el) => getComputedStyle(el).borderRadius)).toBe(surface.borderRadius);
      }
    });
  }

  test('learning source cards keep their compact spacing and do not lift on hover', async ({ page }) => {
    await page.goto('/about');
    const card = page.locator('ul.learning-sources > li.source-card').first();
    const style = () =>
      card.evaluate((el) => {
        const { paddingTop, paddingLeft, rowGap, transform } = getComputedStyle(el);
        return { paddingTop, paddingLeft, rowGap, transform };
      });

    const before = await style();
    const shadowBefore = await boxShadowOf(card);
    const rem = await page.evaluate(() => Number.parseFloat(getComputedStyle(document.documentElement).fontSize));
    // Tighter than the global .card's 1.5rem padding and 1rem gap
    expect(before).toMatchObject({ paddingTop: `${rem}px`, paddingLeft: `${rem}px`, rowGap: `${rem / 2}px` });

    await card.hover();
    expect((await style()).transform).toBe(before.transform);
    expect(await boxShadowOf(card)).toBe(shadowBefore);
  });

  test('learning source links point to expected URLs', async ({ page }) => {
    await page.goto('/about');
    const list = page.locator('ul.learning-sources');

    const sources = [
      { name: 'Wes Bos', href: 'https://wesbos.com/courses' },
      { name: 'Scott Tolinski', href: 'https://tolin.ski' },
      { name: 'Josh Comeau', href: 'https://www.joshwcomeau.com' },
      { name: 'Amy Kapernick', href: 'https://www.amyskapers.dev/' },
      { name: 'Matt Pocock', href: 'https://www.aihero.dev/' },
      { name: 'Syntax', href: 'https://syntax.fm' },
    ];

    for (const expected of sources) {
      const link = list.locator(`a[href="${expected.href}"]`);
      await expect(link).toBeVisible();
      await expect(link).toHaveText(new RegExp(expected.name));
    }
  });

  test('learning source cards open their links in a new tab safely', async ({ page }) => {
    await page.goto('/about');
    const links = page.locator('ul.learning-sources a');
    const count = await links.count();
    expect(count).toBeGreaterThan(0);
    for (let i = 0; i < count; i += 1) {
      const link = links.nth(i);
      await expect(link).toHaveAttribute('target', '_blank');
      await expect(link).toHaveAttribute('href', /^https:\/\//);
    }
  });

  test('notable works are shown for the sources that have one', async ({ page }) => {
    await page.goto('/about');
    const list = page.locator('ul.learning-sources');

    await expect(list.locator('a[href="https://levelup.video"]')).toHaveText(/Level Up Tutorials/);
    await expect(list.locator('a[href="https://www.joyofreact.com"]')).toHaveText(/The Joy of React/);
    await expect(list.locator('a[href="https://www.youtube.com/watch?v=taJlPG82Ucw"]')).toBeVisible();
  });

  test('every learning source card lists at least one subject', async ({ page }) => {
    await page.goto('/about');
    const cards = page.locator('ul.learning-sources > li.source-card');
    const count = await cards.count();
    expect(count).toBeGreaterThan(0);
    for (let i = 0; i < count; i += 1) {
      const subjects = cards.nth(i).locator('ul.subjects > li');
      expect(await subjects.count()).toBeGreaterThan(0);
    }
  });

  test('subjects render as low-emphasis outline badges, not filled ones', async ({ page }) => {
    await page.goto('/about');
    const badges = page.locator('ul.learning-sources .badge');
    const count = await badges.count();
    expect(count).toBeGreaterThan(5);
    for (let i = 0; i < count; i += 1) {
      await expect(badges.nth(i)).toHaveClass(/badge-outline/);
      await expect(badges.nth(i)).not.toHaveClass(/badge-default/);
    }
  });

  test('learning source cards form a multi-column grid on desktop and stack on mobile', async ({ page }) => {
    await page.goto('/about');
    const list = page.locator('ul.learning-sources');

    const desktopColumns = await list.evaluate((el) => getComputedStyle(el as Element).gridTemplateColumns.split(' ').length);
    expect(desktopColumns).toBeGreaterThan(1);

    await page.setViewportSize({ width: 375, height: 800 });
    const mobileColumns = await list.evaluate((el) => getComputedStyle(el as Element).gridTemplateColumns.split(' ').length);
    expect(mobileColumns).toBe(1);

    const overflowX = await list.evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(overflowX).toBeLessThanOrEqual(2);
  });

  // Mobile viewport: ensure cat section has no horizontal overflow and second image fits viewport
  test('mobile: cat section no horizontal overflow; second cat image fully visible', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto('/about');

    const catSection = page.locator('.cat-pics');
    await catSection.scrollIntoViewIfNeeded();

    // The cat section itself should not horizontally overflow its own box
    const sectionOverflowX = await catSection.evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(sectionOverflowX).toBeLessThanOrEqual(2);

    // Second image inside .cat-pics is fully within the cat section horizontally
    const img = page.locator('.cat-pics figure:nth-of-type(2) img');
    await expect(img).toBeVisible();

    const [imgBox, sectionBox] = await Promise.all([img.boundingBox(), catSection.boundingBox()]);
    expect(imgBox && sectionBox).toBeTruthy();
    if (imgBox && sectionBox) {
      expect(imgBox.x).toBeGreaterThanOrEqual(sectionBox.x - 1);
      expect(imgBox.x + imgBox.width).toBeLessThanOrEqual(sectionBox.x + sectionBox.width + 1);
    }
  });

  test('renders decorative separators between sections', async ({ page }) => {
    await page.goto('/about');
    const separators = page.locator('[data-separator-root]');
    await expect(separators).toHaveCount(3);
    await expect(separators.first()).toBeVisible();
    const orientations = await separators.evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.orientation));
    expect(orientations.every((o) => o === 'horizontal')).toBeTruthy();
  });

  test('cat images are constrained to a consistent aspect ratio', async ({ page }) => {
    await page.setViewportSize({ width: 800, height: 1000 });
    await page.goto('/about');
    const catSection = page.locator('.cat-pics');
    await expect(catSection).toBeVisible();
    await catSection.scrollIntoViewIfNeeded();

    const aspectWrappers = catSection.locator('[data-aspect-ratio-root]');
    await expect(aspectWrappers).toHaveCount(2);
    await expect(aspectWrappers.first()).toBeVisible();

    const ratios = await aspectWrappers.evaluateAll((els) =>
      els.map((el) => {
        const rect = el.getBoundingClientRect();
        return rect.width / rect.height;
      }),
    );
    for (const ratio of ratios) {
      expect(Math.abs(ratio - 4 / 3)).toBeLessThan(0.05);
    }
  });
});
