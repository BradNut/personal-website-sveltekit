import { expect, type Locator, type Page, test } from '@playwright/test';
import { backgroundOf, borderRadiusOf, boxShadowOf, surfaceOfClass } from './helpers/computed-style.ts';

/** Every kind of Card, with the page it lives on (see GLOSSARY.md, Card). */
const CARD_KINDS = [
  { kind: 'article', path: '/', selector: 'section.articles article.card' },
  { kind: 'learning source', path: '/about', selector: 'ul.learning-sources > li.source-card' },
  { kind: 'portfolio project', path: '/portfolio', selector: '[data-tabs-content]:not([hidden]) .portfolio' },
  { kind: 'album', path: '/', selector: '.albumsStyles .albumStyles' },
] as const;

/** The root font size in px, so rem-based expectations hold whatever the root size is. */
function remOf(page: Page): Promise<number> {
  return page.evaluate(() => Number.parseFloat(getComputedStyle(document.documentElement).fontSize));
}

function styleOf(locator: Locator, properties: string[]): Promise<Record<string, string>> {
  return locator.evaluate((el, props) => {
    const cs = getComputedStyle(el);
    return Object.fromEntries(props.map((p) => [p, cs.getPropertyValue(p)]));
  }, properties);
}

test.describe('Cards', () => {
  for (const colorScheme of ['light', 'dark'] as const) {
    for (const { kind, path, selector } of CARD_KINDS) {
      test(`${kind} cards share the card surface in ${colorScheme} mode`, async ({ page }) => {
        await page.emulateMedia({ colorScheme });
        await page.goto(path);
        const surface = await surfaceOfClass(page, 'card');
        expect(surface.boxShadow).not.toBe('none');

        const cards = page.locator(selector);
        const count = await cards.count();
        expect(count).toBeGreaterThan(0);
        for (let i = 0; i < count; i += 1) {
          const card = cards.nth(i);
          expect(await boxShadowOf(card)).toBe(surface.boxShadow);
          expect(await backgroundOf(card)).toBe(surface.backgroundColor);
          expect(await borderRadiusOf(card)).toBe(surface.borderRadius);
        }
      });
    }
  }

  test('the card surface carries no layout of its own', async ({ page }) => {
    await page.goto('/');
    const layout = await page.evaluate(() => {
      const probe = document.createElement('div');
      probe.className = 'card';
      document.body.appendChild(probe);
      const { display, paddingTop, maxWidth } = getComputedStyle(probe);
      probe.remove();
      return { display, paddingTop, maxWidth };
    });
    expect(layout).toEqual({ display: 'block', paddingTop: '0px', maxWidth: 'none' });
  });

  test('article cards keep their own layout', async ({ page }) => {
    await page.goto('/');
    const rem = await remOf(page);
    const card = page.locator('section.articles article.card').first();
    expect(await styleOf(card, ['display', 'padding-top', 'row-gap', 'max-width'])).toEqual({
      display: 'grid',
      'padding-top': `${1.5 * rem}px`,
      'row-gap': `${rem}px`,
      'max-width': `${50 * rem}px`,
    });
  });

  test('portfolio project cards keep their two-column layout on desktop and do not lift on hover', async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto('/portfolio');
    const card = page.locator('[data-tabs-content]:not([hidden]) .portfolio').first();
    await expect(card).toBeVisible();

    const columns = await card.evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length);
    expect(columns).toBe(2);

    const before = await styleOf(card, ['transform', 'box-shadow']);
    await card.locator('> .portfolio-details').hover();
    expect(await styleOf(card, ['transform', 'box-shadow'])).toEqual(before);
  });

  test('album cards pad their artwork and lift on hover', async ({ page }) => {
    await page.goto('/');
    const rem = await remOf(page);
    const card = page.locator('.albumsStyles .albumStyles').first();
    await expect(card).toBeVisible();
    expect(await styleOf(card, ['padding-top', 'padding-left'])).toEqual({ 'padding-top': `${rem}px`, 'padding-left': `${rem}px` });

    const before = await styleOf(card, ['transform']);
    await card.hover();
    // Wait for the 0.3s transform transition to finish
    await page.waitForTimeout(400);
    expect((await styleOf(card, ['transform'])).transform).not.toBe(before.transform);
  });

  test('mobile: album card shadows are not clipped by the scrolling album list', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 900 });
    await page.goto('/');
    const list = page.locator('.albumsStyles');
    const card = list.locator('.albumStyles').first();
    await expect(card).toBeVisible();

    // The list clips at its padding box, so the card needs room on every side for its shadow's blur
    const [cardBox, listBox, listBorder] = await Promise.all([
      card.boundingBox(),
      list.boundingBox(),
      list.evaluate((el) => Number.parseFloat(getComputedStyle(el).borderLeftWidth)),
    ]);
    expect(cardBox && listBox).toBeTruthy();
    if (cardBox && listBox) {
      const minRoom = 8;
      expect(cardBox.x - (listBox.x + listBorder)).toBeGreaterThanOrEqual(minRoom);
      expect(listBox.x + listBox.width - (cardBox.x + cardBox.width)).toBeGreaterThanOrEqual(minRoom);
      expect(cardBox.y - listBox.y).toBeGreaterThanOrEqual(minRoom);
    }
  });
});
