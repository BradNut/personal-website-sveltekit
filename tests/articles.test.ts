import { expect, test } from '@playwright/test';
import { ARTICLES_PER_PAGE, FAKE_WALLABAG } from './helpers/fake-services/fixture.ts';

test.describe('Articles page', () => {
  test('says the pieces are by other authors and links to Writing', async ({ page }) => {
    await page.goto('/articles/1');
    const line = page.getByText('These pieces are by other authors.');
    await expect(line).toBeVisible();
    await expect(line.getByRole('link', { name: 'Writing' })).toHaveAttribute('href', '/writing');
  });

  test('mobile layout: columns grid is a single column and fits viewport', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 900 });
    await page.goto('/articles/1');

    const columns = page.locator('.columns');
    await expect(columns.locator('article.card')).toHaveCount(ARTICLES_PER_PAGE);

    const styles = await columns.evaluate((el) => {
      const cs = getComputedStyle(el);
      return {
        gridTemplateColumns: cs.gridTemplateColumns,
        gap: cs.gap,
        minHeight: cs.minHeight,
      };
    });

    expect(styles.gridTemplateColumns.split(' ').length).toBe(1);
    expect(styles.gap).toBe('15px');
    expect(styles.minHeight).toBe('auto');
  });

  test('tablet layout: columns grid uses two columns', async ({ page }) => {
    await page.setViewportSize({ width: 800, height: 900 });
    await page.goto('/articles/1');

    const columns = page.locator('.columns');
    await expect(columns.locator('article.card')).toHaveCount(ARTICLES_PER_PAGE);

    const styles = await columns.evaluate((el) => {
      const cs = getComputedStyle(el);
      return {
        gridTemplateColumns: cs.gridTemplateColumns,
        gap: cs.gap,
        minHeight: cs.minHeight,
      };
    });

    expect(styles.gridTemplateColumns.split(' ').length).toBe(2);
    expect(styles.gap).toBe('25px');
    expect(styles.minHeight).toBe('auto');
  });

  test('desktop layout: cards on a page with one row stay at their natural height', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/articles/1');

    const columns = page.locator('.columns');
    await expect(columns.locator('article.card')).toHaveCount(ARTICLES_PER_PAGE);

    // The fixture's last page is full, so trim this page to one row, as a short last page renders
    const desktopColumns = 2;
    const { cardHeight, columnsMinHeight } = await columns.evaluate((el, cardsInRow) => {
      const cards = [...el.querySelectorAll<HTMLElement>('article.card')];
      for (const card of cards.slice(cardsInRow)) card.remove();
      return {
        cardHeight: cards[0].getBoundingClientRect().height,
        columnsMinHeight: Number.parseFloat(getComputedStyle(el).minHeight),
      };
    }, desktopColumns);

    // The grid still reserves its height, so the bottom pagination doesn't move while the skeleton shows
    expect(columnsMinHeight).toBeGreaterThan(0);
    expect(cardHeight).toBeLessThan(columnsMinHeight / 2);
  });

  test('the last page holds the remaining published articles and there is no page beyond it', async ({ page }) => {
    await page.goto(`/articles/${FAKE_WALLABAG.publishedPages}`);
    await expect(page.locator('.columns article.card')).toHaveCount(ARTICLES_PER_PAGE);
    await expect(page.locator('.top-pagination [data-pagination-page]').last()).toHaveText(`${FAKE_WALLABAG.publishedPages}`);
    await expect(page.locator('.top-pagination [data-pagination-next]')).toBeDisabled();
  });

  test('with more than seven pages the page list collapses around the current page', async ({ page }) => {
    // Bits UI only shows an ellipsis from 8 pages; the pagination layout tests need one to appear.
    expect(FAKE_WALLABAG.publishedPages).toBe(8);
    await page.goto('/articles/4');
    await expect(page.locator('.top-pagination [data-pagination-page]')).toHaveText(['1', '3', '4', '5', '8']);
    await expect(page.locator('.top-pagination .ellipsis')).toHaveCount(2);
  });

  test('entries Wallabag does not return for the programming tag are never published', async ({ page }) => {
    // These entries are the newest added, so they would lead page 1 if they were published
    expect(FAKE_WALLABAG.unpublishedTitles.length).toBeGreaterThan(0);
    await page.goto('/articles/1');
    await expect(page.locator('.columns article.card').first()).toBeVisible();
    for (const title of FAKE_WALLABAG.unpublishedTitles) {
      await expect(page.getByText(title)).toHaveCount(0);
    }
  });
});
