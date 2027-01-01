import { expect, type Locator, type Page, test } from '@playwright/test';
import { backgroundOf } from './helpers/computed-style.ts';
import { emptyLists } from './helpers/empty-lists.ts';
import { FAKE_BANDCAMP } from './helpers/fake-services/fixture.ts';
import { registerLayoutNavTests } from './helpers/layout-nav-tests';
import { WRITING_FIXTURES } from './helpers/writing-fixtures.ts';

/** Opens the home page with one of its lists emptied. */
async function openHomeWithout(page: Page, list: 'latestWriting' | 'currentlyReading') {
  await emptyLists(page, [list]);
  await page.goto('/about');
  await page.getByRole('navigation', { name: 'header navigation' }).getByRole('link', { name: 'Home' }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Currently listening to', exact: true })).toBeVisible();
}

test.describe('Home page', () => {
  test('has expected main heading', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('h1')).toHaveText("Hello! I'm Bradley Shellnut.");
  });

  test('still opens with page data a browser kept from before the site had reading data', async ({ page }) => {
    await page.route('**/__data.json*', async (route) => {
      const response = await route.fetch();
      const body = (await response.text()).replaceAll('"currentlyReading":', '"unknownToThisRelease":');
      await route.fulfill({ response, body });
    });
    await page.goto('/about');
    await page.getByRole('navigation', { name: 'header navigation' }).getByRole('link', { name: 'Home' }).click();

    await expect(page.getByRole('heading', { level: 1 })).toHaveText("Hello! I'm Bradley Shellnut.");
    await expect(page.getByRole('heading', { name: 'Favorite Articles' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Currently reading' })).toHaveCount(0);
  });

  for (const path of ['', '/reading', '/articles/1']) {
    test(`browsers keep no data of ${path || '/'}, which a later release may not understand`, async ({ request }) => {
      const data = await request.get(`${path}/__data.json`);
      expect(data.status()).toBe(200);
      expect(data.headers()['cache-control']).toBe('private, no-store');
    });
  }

  registerLayoutNavTests({ path: '/', activeLink: 'Home', hoverLink: 'Portfolio' });

  test('header navigation uses bits-ui navigation-menu structure', async ({ page }) => {
    await page.goto('/');
    const headerNav = page.locator('nav[aria-label="header navigation"]');

    // Check for NavigationMenu.Root structure (data-orientation attribute is used by bits-ui)
    const root = headerNav.locator('ul[data-orientation]');
    await expect(root).toBeVisible();

    // Check for NavigationMenu.List
    const list = headerNav.locator('ul');
    await expect(list).toBeVisible();

    // Check for NavigationMenu.Item wrappers (li elements)
    const items = headerNav.locator('ul > li');
    const itemCount = await items.count();
    expect(itemCount).toBe(6);

    // Check that each item contains a NavigationMenu.Link
    for (let i = 0; i < itemCount; i++) {
      const item = items.nth(i);
      const link = item.locator('a');
      await expect(link).toBeVisible();
    }
  });

  test('shows key sections', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 2, name: 'Currently listening to', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Favorite Articles' })).toBeVisible();
  });

  test('shows the newest three pieces of writing above the albums and articles', async ({ page }) => {
    await page.goto('/');
    const latest = page.getByRole('region', { name: 'Latest writing' });
    await expect(latest.locator('li a')).toHaveText(WRITING_FIXTURES.newestFirst.slice(0, 3).map(({ title }) => title));
    await expect(latest.getByRole('link', { name: 'All writing' })).toHaveAttribute('href', '/writing');
    await expect(page.getByText(WRITING_FIXTURES.draft.title)).toHaveCount(0);

    const [latestBox, socialBox] = await Promise.all([latest.boundingBox(), page.locator('.social-info').boundingBox()]);
    expect(latestBox && socialBox && latestBox.y + latestBox.height <= socialBox.y).toBe(true);
  });

  test('shows the three most recently updated books in progress, with a link to the rest', async ({ page }) => {
    await page.goto('/');
    const reading = page.getByRole('region', { name: 'Currently reading' });
    await expect(reading.getByRole('heading', { level: 3 })).toContainText(['The Strength of the Few', 'Light Bringer', 'A Book Without a Cover']);
    await expect(page.getByText('Edgedancer')).toHaveCount(0);

    const covers = reading.locator('img');
    await expect(covers).toHaveCount(2);
    for (const cover of await covers.all()) {
      await expect(cover).toHaveAttribute('loading', 'lazy');
      await cover.scrollIntoViewIfNeeded();
      await expect(cover).toHaveJSProperty('naturalWidth', 300);
    }

    await reading.getByRole('link', { name: "More on what I'm reading" }).click();
    await expect(page).toHaveURL(/\/reading$/);
  });

  test('sends the browser no more books than it shows', async ({ request }) => {
    // The fourth book in progress, the last one finished, and the yearly counts
    expect(await (await request.get('/')).text()).not.toMatch(/Edgedancer|The Talisman|booksPerYear/);
  });

  test('renders the first six Bandcamp albums', async ({ page }) => {
    await page.goto('/');
    const albums = page.locator('.albumsStyles .album-link');
    await expect(albums).toHaveCount(FAKE_BANDCAMP.shownAlbums.length);
    for (const [index, album] of FAKE_BANDCAMP.shownAlbums.entries()) {
      await expect(albums.nth(index)).toHaveAttribute('href', album.url);
      await expect(albums.nth(index)).toContainText(album.artist);
    }
  });

  test.describe('on a phone', () => {
    // Below 575px wide the album list becomes a scroll box
    test.use({ viewport: { width: 412, height: 839 } });

    test('the page ends at the footer, with nothing from the album scroll box below it', async ({ page }) => {
      await page.goto('/', { waitUntil: 'networkidle' });
      await expect(page.locator('.albumsStyles .album-link')).toHaveCount(FAKE_BANDCAMP.shownAlbums.length);

      const { pageHeight, footerBottom } = await page.evaluate(() => ({
        pageHeight: document.documentElement.scrollHeight,
        footerBottom: Math.ceil(document.querySelector('footer')?.getBoundingClientRect().bottom ?? 0) + window.scrollY,
      }));
      expect(pageHeight).toBeLessThanOrEqual(footerBottom);
    });
  });

  test('renders the three newest favorite article cards', async ({ page }) => {
    await page.goto('/');
    // The home page loads the first 3 published articles; the fake Wallabag has more than that
    await expect(page.locator('section.articles article.card')).toHaveCount(3);
  });

  test('article cards have hover state', async ({ page }) => {
    await page.goto('/');
    const firstCard = page.locator('section.articles article').first();
    await expect(firstCard).toBeVisible();

    // Check that card has transition property for smooth hover effect
    const transition = await firstCard.evaluate((el) => {
      const cs = getComputedStyle(el);
      return cs.transition;
    });

    expect(transition).not.toBe('');
  });

  test('article cards maintain responsive layout', async ({ page }) => {
    await page.goto('/');

    // Test desktop layout
    await page.setViewportSize({ width: 1200, height: 800 });
    const cardsDesktop = page.locator('section.articles article');
    await expect(cardsDesktop.first()).toBeVisible();

    // Test mobile layout
    await page.setViewportSize({ width: 375, height: 800 });
    const cardsMobile = page.locator('section.articles article');
    await expect(cardsMobile.first()).toBeVisible();
  });

  test('article title links navigate to correct URLs', async ({ page }) => {
    await page.goto('/');

    const firstCard = page.locator('section.articles article').first();
    const link = firstCard.getByRole('link').first();
    await expect(link).toBeVisible();

    const href = await link.getAttribute('href');
    expect(href).toBeTruthy();
    expect(href).toMatch(/^https?:\/\//);
  });

  test('"more articles" link points to /articles and navigates', async ({ page }) => {
    await page.goto('/');
    const more = page.locator('a.moreArticles');
    await expect(more).toHaveAttribute('href', '/articles/1');
    await expect(more).toContainText('more articles');
    await more.scrollIntoViewIfNeeded();
    const href = await more.getAttribute('href');
    expect(href).toMatch(/\/articles(\/\d+)?\/?$/);
    if (href) {
      await page.goto(href);
    }
    await expect(page).toHaveURL(/\/articles(\/\d+)?\/?$/, { timeout: 15000 });
  });

  test('"more articles" button has analytics attributes', async ({ page }) => {
    await page.goto('/');
    const more = page.locator('a.moreArticles');
    await expect(more).toHaveAttribute('data-umami-event', 'View More Articles');
    const count = await more.getAttribute('data-umami-event-count');
    expect(count).toBeTruthy();
  });

  test('hr divider has non-zero rendered height and a visible background color', async ({ page }) => {
    await page.goto('/');
    const hr = page.locator('.home hr').first();
    await expect(hr).toBeVisible();

    const styles = await hr.evaluate((el) => {
      const cs = getComputedStyle(el);
      return {
        height: cs.height,
        backgroundColor: cs.backgroundColor,
      };
    });

    const heightPx = Number.parseFloat(styles.height);
    expect(heightPx).toBeGreaterThan(0);
    expect(styles.backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
    expect(styles.backgroundColor).not.toBe('transparent');
  });

  test('has a visible hr divider between bio block and social-info section', async ({ page }) => {
    await page.goto('/');
    const home = page.locator('.home');
    const hr = home.locator('hr').first();
    await expect(hr).toBeVisible();

    const socialInfo = home.locator('.social-info');
    const [hrBox, socialBox] = await Promise.all([hr.boundingBox(), socialInfo.boundingBox()]);
    expect(hrBox).toBeTruthy();
    expect(socialBox).toBeTruthy();
    if (hrBox && socialBox) {
      expect(hrBox.y).toBeLessThan(socialBox.y);
    }
  });

  test('has social/contact links', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('link', { name: 'Open LinkedIn externally (opens in a new tab)', exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Open Github externally (opens in a new tab)', exact: true })).toBeVisible();
  });

  test('small viewport: Bandcamp grid 2x3 above Articles', async ({ page }) => {
    await page.setViewportSize({ width: 600, height: 1200 });
    await page.goto('/');
    const albumsGrid = page.locator('.albumsStyles');
    const articlesSection = page.locator('section.articles');

    // Skip if no albums loaded (API unavailable in CI)
    const albumCount = await page.locator('.albumsStyles .album-artwork').count();
    if (albumCount === 0) {
      test.skip();
      return;
    }

    await expect(albumsGrid).toBeVisible();
    await expect(articlesSection).toBeVisible();

    // Order: Bandcamp above Articles
    const [albumsTop, articlesTop] = await Promise.all([
      albumsGrid.boundingBox().then((b) => b?.y ?? Number.POSITIVE_INFINITY),
      articlesSection.boundingBox().then((b) => b?.y ?? Number.NEGATIVE_INFINITY),
    ]);
    expect(albumsTop).toBeLessThan(articlesTop);

    // Layout: assert first two items share the same row, third wraps to next row
    const albumItems = page.locator('.albumsStyles .album-artwork');
    const n = await albumItems.count();
    expect(n).toBeGreaterThanOrEqual(3);
    const [b0, b1, b2] = await Promise.all([albumItems.nth(0).boundingBox(), albumItems.nth(1).boundingBox(), albumItems.nth(2).boundingBox()]);
    expect(b0 && b1 && b2).toBeTruthy();
    if (b0 && b1 && b2) {
      expect(Math.abs(b0.y - b1.y)).toBeLessThan(6); // same row
      expect(b2.y).toBeGreaterThan(b0.y + 10); // next row
    }
  });

  test('mobile viewport: Bandcamp vertical scroll, Articles stacked', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 900 });
    await page.goto('/');
    const albumsGrid = page.locator('.albumsStyles');
    const articlesSection = page.locator('section.articles');

    // Skip if no albums loaded (API unavailable in CI)
    const albumCount = await page.locator('.albumsStyles .album-artwork').count();
    if (albumCount === 0) {
      test.skip();
      return;
    }

    await expect(albumsGrid).toBeVisible();
    await expect(articlesSection).toBeVisible();

    // Order: Bandcamp above Articles
    const [albumsTop, articlesTop] = await Promise.all([
      albumsGrid.boundingBox().then((b) => b?.y ?? Number.POSITIVE_INFINITY),
      articlesSection.boundingBox().then((b) => b?.y ?? Number.NEGATIVE_INFINITY),
    ]);
    expect(albumsTop).toBeLessThan(articlesTop);

    // Layout: single column and scrollable vertically
    const scrollInfo = await albumsGrid.evaluate((el) => ({
      overflowY: getComputedStyle(el).overflowY,
      scrollHeight: el.scrollHeight,
      clientHeight: el.clientHeight,
    }));
    expect(scrollInfo.clientHeight).toBeLessThan(scrollInfo.scrollHeight);
    expect(['auto', 'scroll']).toContain(scrollInfo.overflowY);

    // Albums are a vertical list (y increasing); first two must be on different rows
    const albumItems = page.locator('.albumsStyles .album-artwork');
    const m = await albumItems.count();
    expect(m).toBeGreaterThanOrEqual(2);
    const [a0, a1] = await Promise.all([albumItems.nth(0).boundingBox(), albumItems.nth(1).boundingBox()]);
    expect(a0 && a1).toBeTruthy();
    if (a0 && a1) {
      expect(a1.y).toBeGreaterThan(a0.y + 10);
      expect(Math.abs(a1.x - a0.x)).toBeLessThan(6);
    }

    // Articles are a vertical list (same x, increasing y).
    // Skip layout assertions when the Wallabag API is unavailable (no real URL in test/CI).
    const boxes = await page
      .locator('section.articles article.card')
      .evaluateAll((els) => els.slice(0, Math.min(4, els.length)).map((el) => el.getBoundingClientRect()));
    if (boxes.length > 0) {
      const x0 = boxes[0].left;
      for (let i = 1; i < boxes.length; i++) {
        expect(Math.abs(boxes[i].left - x0)).toBeLessThan(6);
        expect(boxes[i].top).toBeGreaterThan(boxes[i - 1].top);
      }
    }
  });

  test.describe('section spacing', () => {
    // 4rem at the site's 10px rem, plus up to 2rem for the heading's margin, the 1px divider and the link's line height
    const SECTION_GAP = { min: 40, max: 60 };

    const edges = async (locator: Locator) => {
      const box = await locator.boundingBox();
      if (!box) throw new Error(`Not rendered: ${locator}`);
      return { top: box.y, bottom: box.y + box.height, left: box.x };
    };

    const partsOf = (page: Page) => {
      const heading = (name: string) => page.getByRole('heading', { level: 2, name, exact: true });
      const latest = page.getByRole('region', { name: 'Latest writing' });
      return {
        writing: heading('Latest writing'),
        writingList: latest.getByRole('list'),
        allWriting: latest.getByRole('link', { name: 'All writing' }),
        reading: heading('Currently reading'),
        moreReading: page.getByRole('link', { name: "More on what I'm reading" }),
        listening: heading('Currently listening to'),
        albums: page.locator('.albumsStyles'),
        articles: heading('Favorite Articles'),
        dividers: page.locator('.home hr'),
      };
    };

    const expectSectionGap = (gap: number) => {
      expect(gap).toBeGreaterThanOrEqual(SECTION_GAP.min);
      expect(gap).toBeLessThanOrEqual(SECTION_GAP.max);
    };

    test('a line in the larger gap separates the writing from the sections below it', async ({ page }) => {
      await page.goto('/');
      const parts = partsOf(page);
      await expect(parts.dividers).toHaveCount(2);

      const [introLine, line, list, link, listening] = await Promise.all(
        [parts.dividers.nth(0), parts.dividers.nth(1), parts.writingList, parts.allWriting, parts.listening].map(edges),
      );
      expect(line.top).toBeGreaterThan(link.bottom);
      expect(line.bottom).toBeLessThan(listening.top);
      expect(line.left).toBe(introLine.left);
      expect(await backgroundOf(parts.dividers.nth(1))).toBe(await backgroundOf(parts.dividers.nth(0)));

      const gapBelowLink = listening.top - link.bottom;
      expectSectionGap(gapBelowLink);
      expect(link.top - list.bottom).toBeLessThan(gapBelowLink / 2);
    });

    test('wide screens keep the albums and articles side by side, starting level', async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto('/');
      const parts = partsOf(page);
      const [listening, articles] = await Promise.all([edges(parts.listening), edges(parts.articles)]);
      expect(Math.abs(listening.top - articles.top)).toBeLessThanOrEqual(1);
      expect(articles.left).toBeGreaterThan(listening.left);
    });

    for (const width of [390, 800]) {
      test(`at ${width}px the order is writing, listening, reading, articles, with the larger gap between them`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.goto('/');
        const parts = partsOf(page);
        const [writing, allWriting, listening, albums, reading, moreReading, articles] = await Promise.all(
          [parts.writing, parts.allWriting, parts.listening, parts.albums, parts.reading, parts.moreReading, parts.articles].map(edges),
        );
        expect(writing.top).toBeLessThan(listening.top);
        expect(listening.top).toBeLessThan(reading.top);
        expect(reading.top).toBeLessThan(articles.top);
        expectSectionGap(listening.top - allWriting.bottom);
        expectSectionGap(reading.top - albums.bottom);
        expectSectionGap(articles.top - moreReading.bottom);
      });

      test(`at ${width}px no gap is left for the books when none are in progress`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await openHomeWithout(page, 'currentlyReading');
        const parts = partsOf(page);
        await expect(parts.reading).toHaveCount(0);
        await expect(parts.moreReading).toHaveCount(0);
        const [albums, articles] = await Promise.all([parts.albums, parts.articles].map(edges));
        expectSectionGap(articles.top - albums.bottom);
      });
    }

    test('wide screens put the books under the albums in the left column, with the larger gap and no line', async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto('/');
      const parts = partsOf(page);
      const [listening, albums, reading, articles] = await Promise.all([parts.listening, parts.albums, parts.reading, parts.articles].map(edges));
      expect(reading.left).toBe(listening.left);
      expect(reading.left).toBeLessThan(articles.left);
      expectSectionGap(reading.top - albums.bottom);
      // The intro's and the writing's, so none between the albums and the books
      await expect(parts.dividers).toHaveCount(2);
    });

    test('with no published writing, one line separates the intro from the albums', async ({ page }) => {
      await openHomeWithout(page, 'latestWriting');

      const parts = partsOf(page);
      await expect(parts.writing).toHaveCount(0);
      await expect(parts.dividers).toHaveCount(1);
      const [intro, line, listening] = await Promise.all([page.getByText('Check me out on'), parts.dividers, parts.listening].map(edges));
      expect(line.top).toBeGreaterThan(intro.bottom);
      expectSectionGap(listening.top - intro.bottom);
    });
  });

  test('mobile layout: albums grid uses max-height and vertical scroll', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 900 });
    await page.goto('/');
    const albumsGrid = page.locator('.albumsStyles');

    // Skip if no albums loaded (API unavailable in CI)
    const albumCount = await page.locator('.albumsStyles .album-artwork').count();
    if (albumCount === 0) {
      test.skip();
      return;
    }

    await expect(albumsGrid).toBeVisible();

    const styles = await albumsGrid.evaluate((el) => {
      const cs = getComputedStyle(el);
      return {
        maxHeight: cs.maxHeight,
        height: cs.height,
        overflowY: cs.overflowY,
        scrollHeight: el.scrollHeight,
        clientHeight: el.clientHeight,
      };
    });

    expect(styles.maxHeight).toBe('500px');
    expect(styles.overflowY).toBe('auto');
    expect(styles.clientHeight).toBeLessThan(styles.scrollHeight);
  });

  test('mobile layout: album cards align at the 550px breakpoint', async ({ page }) => {
    await page.goto('/');
    const albumCards = page.locator('.albumStyles');
    const albumCount = await albumCards.count();
    if (albumCount === 0) {
      test.skip();
      return;
    }

    await page.setViewportSize({ width: 550, height: 900 });
    const alignItems = await albumCards.first().evaluate((el) => getComputedStyle(el).alignItems);
    expect(alignItems).toBe('center');
  });

  test('mobile layout: album artwork is centered in its card, whatever the title length', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 900 });
    await page.goto('/');
    const albumCards = page.locator('.albumStyles');
    if ((await albumCards.count()) === 0) {
      test.skip();
      return;
    }

    const offsets = await albumCards.evaluateAll((cards) =>
      cards.map((card) => {
        const cardBox = card.getBoundingClientRect();
        const artBox = card.querySelector('.album-artwork')?.getBoundingClientRect();
        if (!artBox) return Number.POSITIVE_INFINITY;
        return Math.abs(artBox.left - cardBox.left - (cardBox.right - artBox.right));
      }),
    );
    for (const offset of offsets) {
      expect(offset).toBeLessThanOrEqual(1);
    }
  });
});
