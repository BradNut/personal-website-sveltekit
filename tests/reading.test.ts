import { expect, test } from '@playwright/test';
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

  test('loads covers from this site, at the same size as a placeholder', async ({ page, baseURL }) => {
    await page.goto('/reading');
    const covers = page.getByRole('region', { name: 'Currently reading' }).locator('img');
    await expect(covers).toHaveCount(3);

    for (const cover of await covers.all()) {
      await cover.scrollIntoViewIfNeeded();
      await expect(cover).toHaveJSProperty('naturalWidth', 300);
      expect(new URL(await cover.evaluate((img: HTMLImageElement) => img.currentSrc)).origin).toBe(baseURL);
    }
    const sizes = await page.locator('.cover').evaluateAll((all) => all.map((el) => [el.clientWidth, el.getBoundingClientRect().height]));
    expect(new Set(sizes.map(([, height]) => Math.round(height))).size).toBe(1);
  });

  test('fits a narrow phone without scrolling sideways', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto('/reading');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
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
