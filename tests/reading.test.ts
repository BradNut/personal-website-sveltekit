import { expect, test } from '@playwright/test';
import { emptyLists } from './helpers/empty-lists.ts';
import { FAKE_JELU } from './helpers/fake-services/fixture.ts';
import { ACTIVE_CLASS, FOOTER_NAV, HEADER_NAV } from './helpers/layout-nav-tests.ts';

/** The fake Jelu's books in progress, most recently updated first; they are spread over its pages of results. */
const IN_PROGRESS = ['The Strength of the Few: A Novel With a Subtitle Long Enough to Wrap', 'Light Bringer', 'A Book Without a Cover', 'Edgedancer'];
const [LONG_TITLE, NOT_STARTED, NO_COVER, NOVELLA] = IN_PROGRESS;

test.describe('Reading page', () => {
  test('shows every book in progress, most recently updated first, and no others', async ({ page }) => {
    const response = await page.goto('/reading');

    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle('Reading | Bradley Shellnut');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Reading');
    await expect(page.getByRole('region', { name: 'Currently reading' }).getByRole('heading', { level: 3 })).toContainText(IN_PROGRESS);
    await expect(page.getByText('Never Shown')).toHaveCount(0);
  });

  test('describes a book with its cover, authors, Series, progress and Open Library page', async ({ page }) => {
    await page.goto('/reading');
    const book = page.getByRole('listitem').filter({ hasText: LONG_TITLE });

    await expect(book).toContainText('James Islington, A Second Author With a Long Name');
    await expect(book).toContainText('Hierarchy #2');
    await expect(book.getByRole('progressbar', { name: `Reading progress for ${LONG_TITLE}` })).toHaveJSProperty('value', 42);
    const link = book.getByRole('link', { name: `${LONG_TITLE} (opens in a new tab)` });
    await expect(link).toHaveAttribute('href', 'https://openlibrary.org/isbn/9781982141219');
    await expect(link).toHaveAttribute('rel', /noopener/);
  });

  test('leaves out what Jelu has not recorded', async ({ page }) => {
    await page.goto('/reading');
    const bookCalled = (title: string) => page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: title }) });

    await expect(bookCalled(NOT_STARTED)).toBeVisible();
    await expect(bookCalled(NOT_STARTED).getByRole('progressbar')).toHaveCount(0);
    await expect(bookCalled(NOVELLA)).toContainText('The Stormlight Archive #2.5');
    await expect(bookCalled(NO_COVER)).toBeVisible();
    await expect(bookCalled(NO_COVER).getByRole('link')).toHaveCount(0);
    await expect(bookCalled(NO_COVER).locator('img')).toHaveCount(0);
  });

  test('shows the last three books finished, latest first, after the books in progress', async ({ page }) => {
    await page.goto('/reading');
    await expect(page.getByRole('heading', { level: 2 })).toHaveText([
      'Currently reading',
      'Recently finished',
      'Favorites',
      'Most read',
      'Books per year',
    ]);

    const books = page.getByRole('region', { name: 'Recently finished' }).getByRole('listitem');
    await expect(books.getByRole('heading', { level: 3 })).toHaveText(['The Talisman', 'The Naked Sun', 'The Caves of Steel']);
    await expect(books.first()).toContainText('Stephen King, Peter Straub');
    await expect(books.nth(1)).toContainText('Robot #2');
    await expect(books.getByRole('progressbar')).toHaveCount(0);

    const covers = books.locator('img');
    await expect(covers).toHaveCount(2);
    for (const cover of await covers.all()) {
      await cover.scrollIntoViewIfNeeded();
      await expect(cover).toHaveJSProperty('naturalWidth', 300);
    }
  });

  test('shows the favorite Series and Universes in the order of the list, each with its author, finished books and cover', async ({ page }) => {
    await page.goto('/reading');
    const cards = page.getByRole('region', { name: 'Favorites' }).getByRole('listitem');

    await expect(cards.getByRole('heading', { level: 3 })).toHaveText([
      'Cosmere',
      'The Lord of the Rings',
      'The Dark Tower',
      'Silo',
      'Red Rising',
      'Robot',
    ]);
    // Neither books in progress nor dropped ones count, but undated finishes do
    await expect(cards).toContainText([
      /Brandon Sanderson\s*4 books finished/,
      /J\.R\.R\. Tolkien\s*3 books finished/,
      /Stephen King\s*2 books finished/,
      /Hugh Howey\s*3 books finished/,
      /Pierce Brown\s*3 books finished/,
      /Isaac Asimov\s*2 books finished/,
    ]);

    for (const [index, cover] of [
      /the-way-of-kings/,
      /the-fellowship-of-the-ring/,
      /the-gunslinger/,
      /wool/,
      /red-rising/,
      /the-caves-of-steel/,
    ].entries()) {
      const image = cards.nth(index).locator('img');
      await image.scrollIntoViewIfNeeded();
      await expect(image).toHaveAttribute('src', cover);
      await expect(image).toHaveJSProperty('naturalWidth', 300);
    }
  });

  test('ranks the most-read Series and authors by finished books, ties by rating and then name', async ({ page }) => {
    await page.goto('/reading');
    const section = page.getByRole('region', { name: 'Most read' });
    await expect(section.getByRole('heading', { level: 3 })).toHaveText(['Series', 'Authors']);

    // No Cosmere, which is a Universe. Robot and The Dark Tower are rated the same, so they go by name
    const series = section.getByRole('list', { name: 'Series' });
    await expect(series.getByRole('listitem')).toHaveText([
      'The Lord of the Rings 3 books',
      'Red Rising 3 books',
      'Silo 3 books',
      'The Stormlight Archive 2 books',
      'Robot 2 books',
    ]);
    const authors = section.getByRole('list', { name: 'Authors' });
    await expect(authors.getByRole('listitem')).toHaveText(['Brandon Sanderson 4 books', 'J.R.R. Tolkien 3 books', 'Pierce Brown 3 books']);

    for (const list of [series, authors]) {
      expect(await list.evaluate((el) => [el.tagName, getComputedStyle(el).listStyleType])).toEqual(['OL', 'decimal']);
    }
    await expect(section.locator('img')).toHaveCount(0);
  });

  test('leaves out an empty Most Read ranking and keeps the other', async ({ page }) => {
    await emptyLists(page, ['mostReadSeries']);
    await page.goto('/about');
    await page.locator(FOOTER_NAV).getByRole('link', { name: 'Reading', exact: true }).click();

    const section = page.getByRole('region', { name: 'Most read' });
    await expect(section.getByRole('heading', { level: 3 })).toHaveText(['Authors']);
    await expect(section.getByRole('list')).toHaveCount(1);
  });

  test('counts the books finished in each year, newest first, without undated or dropped ones', async ({ page }) => {
    await page.goto('/reading');
    const years = page.getByRole('region', { name: 'Books per year' });

    // Dust, finished on December 31, counts for 2025, and The Caves of Steel, on January 1, for 2026
    await expect(years.locator('dt')).toHaveText(['2026', '2025', '2024', '2023', '2022', '2021']);
    await expect(years.locator('dd')).toHaveText(['3 books', '3 books', '3 books', '2 books', '1 book', '2 books']);
  });

  for (const { empty, left } of [
    { empty: [], left: ['Currently reading', 'Recently finished', 'Favorites', 'Most read', 'Books per year'] },
    { empty: ['currentlyReading'], left: ['Recently finished', 'Favorites', 'Most read', 'Books per year'] },
    { empty: ['recentlyFinished'], left: ['Currently reading', 'Favorites', 'Most read', 'Books per year'] },
    { empty: ['booksPerYear'], left: ['Currently reading', 'Recently finished', 'Favorites', 'Most read'] },
    { empty: ['favorites'], left: ['Currently reading', 'Recently finished', 'Most read', 'Books per year'] },
    { empty: ['mostReadSeries', 'mostReadAuthors'], left: ['Currently reading', 'Recently finished', 'Favorites', 'Books per year'] },
    { empty: ['currentlyReading', 'favorites', 'mostReadSeries', 'mostReadAuthors', 'booksPerYear'], left: ['Recently finished'] },
  ]) {
    test(`has one line between each two of these sections: ${left.join(', ')}`, async ({ page }) => {
      await emptyLists(page, empty);
      await page.goto('/about');
      await page.locator(FOOTER_NAV).getByRole('link', { name: 'Reading', exact: true }).click();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Reading');
      await expect(page.getByRole('heading', { level: 2 })).toHaveText(left);

      const lines = await page.locator('.reading > *').evaluateAll((all) =>
        all.map((el) => {
          const { borderTopWidth, borderBottomWidth } = getComputedStyle(el);
          return [borderTopWidth, borderBottomWidth];
        }),
      );
      // The page's heading, the first section, then the rest
      expect(lines).toEqual([['0px', '0px'], ['0px', '0px'], ...left.slice(1).map(() => ['1px', '0px'])]);
    });
  }

  test('loads covers from this site, at the same size as a placeholder', async ({ page, baseURL }) => {
    await page.goto('/reading');
    const covers = page.getByRole('region', { name: 'Currently reading' }).locator('img');
    await expect(covers).toHaveCount(3);

    for (const cover of await covers.all()) {
      await cover.scrollIntoViewIfNeeded();
      await expect(cover).toHaveJSProperty('naturalWidth', 300);
      expect(new URL(await cover.evaluate((img: HTMLImageElement) => img.currentSrc)).origin).toBe(baseURL);
    }
    const sizes = await page
      .getByRole('region', { name: 'Currently reading' })
      .locator('.cover')
      .evaluateAll((all) => all.map((el) => [el.clientWidth, el.getBoundingClientRect().height]));
    expect(new Set(sizes.map(([, height]) => Math.round(height))).size).toBe(1);
  });

  test('fits a narrow phone without scrolling sideways', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto('/reading');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  });

  for (const width of [390, 1280]) {
    test(`keeps the books of a list on one row at ${width}px, scrolling only when they do not fit`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/reading');
      const books = page.getByRole('region', { name: 'Currently reading' }).getByRole('listitem');
      await expect(books).toHaveCount(IN_PROGRESS.length);

      const tops = await books.evaluateAll((all) => all.map((el) => Math.round(el.getBoundingClientRect().top)));
      expect(new Set(tops).size).toBe(1);
      const scrolls = await books.first().evaluate((el) => (el.parentElement?.scrollWidth ?? 0) > (el.parentElement?.clientWidth ?? 0));
      expect(scrolls).toBe(width === 390);
      await books.last().scrollIntoViewIfNeeded();
      await expect(books.last()).toBeInViewport({ ratio: 0.5 });
    });
  }

  test('shows whole covers instead of cropping them, since audiobook covers are square', async ({ page }) => {
    await page.goto('/reading');
    const fits = await page.locator('img.cover').evaluateAll((all) => all.map((el) => getComputedStyle(el).objectFit));
    expect(fits.length).toBeGreaterThan(0);
    expect(new Set(fits)).toEqual(new Set(['contain']));
  });

  test('is linked in the footer, highlighted there, and not in the header', async ({ page }) => {
    await page.goto('/reading');
    await expect(page.locator(FOOTER_NAV).getByRole('link', { name: 'Reading', exact: true })).toHaveClass(ACTIVE_CLASS);
    await expect(page.locator(HEADER_NAV).getByRole('link', { name: 'Reading' })).toHaveCount(0);
    await expect(page.locator(HEADER_NAV).getByRole('link')).toHaveCount(6);

    await page.goto('/about');
    const link = page.locator(FOOTER_NAV).getByRole('link', { name: 'Reading', exact: true });
    await expect(link).not.toHaveClass(ACTIVE_CLASS);
    await expect(link).toHaveAttribute('href', '/reading');
  });

  test('is a page browsers may keep', async ({ request }) => {
    expect((await request.get('/reading')).headers()['cache-control']).toMatch(/^max-age=\d+$/);
  });

  test('never sends the Jelu address or token to the browser', async ({ request }) => {
    const response = await request.get('/reading');
    const sent = `${JSON.stringify(response.headers())}${await response.text()}`;
    expect(sent).not.toContain(new URL(FAKE_JELU.url).host);
    expect(sent).not.toContain(FAKE_JELU.token);
  });
});

test.describe('Book covers', () => {
  const cover = FAKE_JELU.userBooks.find(({ book }) => book.image)?.book.image;

  test('are served as images that browsers may keep for a week', async ({ request }) => {
    const response = await request.get(`/api/books/covers/${cover}`);
    expect(response.status()).toBe(200);
    expect(response.headers()).toMatchObject({ 'content-type': 'image/png', 'cache-control': 'max-age=604800', 'x-content-type-options': 'nosniff' });
  });

  for (const name of ['no-such-cover.png', 'notes.txt', 'cover.svg', '..%2Fjelu.png', '.hidden.png']) {
    test(`answers 404 for ${name}`, async ({ request }) => {
      expect((await request.get(`/api/books/covers/${name}`)).status()).toBe(404);
    });
  }
});
