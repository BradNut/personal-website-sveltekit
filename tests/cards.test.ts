import { expect, type Page, test } from '@playwright/test';
import { backgroundOf, borderRadiusOf, boxShadowOf, computedStyleOf, computedStyleOfProbe, surfaceOfClass } from './helpers/computed-style.ts';

/** Every kind of Card, with the page it lives on (see GLOSSARY.md, Card). */
const CARD_KINDS = [
  { kind: 'article', path: '/', selector: 'section.articles article.card' },
  { kind: 'learning source', path: '/about', selector: 'ul.learning-sources > li.source-card' },
  { kind: 'portfolio project', path: '/portfolio', selector: '[data-tabs-content]:not([hidden]) .portfolio' },
  { kind: 'favorite', path: '/reading', selector: 'section[aria-labelledby="favorites"] li' },
  { kind: 'album', path: '/', selector: '.albumsStyles .albumStyles' },
] as const;

/** The root font size in px, so rem-based expectations hold whatever the root size is. */
function remOf(page: Page): Promise<number> {
  return page.evaluate(() => Number.parseFloat(getComputedStyle(document.documentElement).fontSize));
}

/**
 * How far the card shadow (`--level-3`: 0 10px 15px -3px) reaches past a card's edge, plus the 2px hover lift above.
 * A scrolling list must leave at least this much room or it clips the shadow.
 */
const SHADOW_REACH_PX = { side: 12, above: 4, below: 22 } as const;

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
    const layout = await computedStyleOfProbe(page, { className: 'card' }, ['display', 'padding-top', 'max-width']);
    expect(layout).toEqual({ display: 'block', 'padding-top': '0px', 'max-width': 'none' });
  });

  test('article cards keep their own layout', async ({ page }) => {
    await page.goto('/');
    const rem = await remOf(page);
    const { 'max-width': cardWidthMax } = await computedStyleOfProbe(page, { style: 'max-width: var(--cardWidthMax)' }, ['max-width']);
    const card = page.locator('section.articles article.card').first();
    expect(await computedStyleOf(card, ['display', 'padding-top', 'row-gap', 'max-width'])).toEqual({
      display: 'grid',
      'padding-top': `${1.5 * rem}px`,
      'row-gap': `${rem}px`,
      'max-width': cardWidthMax,
    });
  });

  test('portfolio project cards keep their two-column layout on desktop and do not lift on hover', async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto('/portfolio');
    const card = page.locator('[data-tabs-content]:not([hidden]) .portfolio').first();
    await expect(card).toBeVisible();

    const columns = await card.evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length);
    expect(columns).toBe(2);

    const before = await computedStyleOf(card, ['transform', 'box-shadow']);
    await card.locator('> .portfolio-details').hover();
    expect(await computedStyleOf(card, ['transform', 'box-shadow'])).toEqual(before);
  });

  test('album cards pad their artwork, lift on hover and zoom their artwork', async ({ page }) => {
    await page.goto('/');
    const rem = await remOf(page);
    const card = page.locator('.albumsStyles .albumStyles').first();
    await expect(card).toBeVisible();
    expect(await computedStyleOf(card, ['padding-top', 'padding-left'])).toEqual({ 'padding-top': `${rem}px`, 'padding-left': `${rem}px` });

    const artwork = card.locator('.album-artwork');
    const transformOf = async (locator: typeof card) => (await computedStyleOf(locator, ['transform'])).transform;
    expect(await transformOf(card)).toBe('none');
    expect(await transformOf(artwork)).toBe('none');

    await card.hover();
    await expect.poll(() => transformOf(card)).not.toBe('none');
    await expect.poll(() => transformOf(artwork)).not.toBe('none');
  });

  test('mobile: album card shadows are not clipped by the scrolling album list', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 900 });
    await page.goto('/');
    const list = page.locator('.albumsStyles');
    const cards = list.locator('.albumStyles');
    await expect(cards.first()).toBeVisible();

    // The list clips at its padding box, so every card needs room for its shadow on every side
    const listBox = await list.boundingBox();
    const firstBox = await cards.first().boundingBox();
    expect(listBox && firstBox).toBeTruthy();
    if (!listBox || !firstBox) return;
    expect(firstBox.x - listBox.x).toBeGreaterThanOrEqual(SHADOW_REACH_PX.side);
    expect(listBox.x + listBox.width - (firstBox.x + firstBox.width)).toBeGreaterThanOrEqual(SHADOW_REACH_PX.side);
    expect(firstBox.y - listBox.y).toBeGreaterThanOrEqual(SHADOW_REACH_PX.above);

    // Scrolled to the end, the last card's shadow below still fits inside the list
    await list.evaluate((el) => el.scrollTo({ top: el.scrollHeight, behavior: 'instant' }));
    const lastBox = await cards.last().boundingBox();
    expect(lastBox).toBeTruthy();
    if (!lastBox) return;
    expect(listBox.y + listBox.height - (lastBox.y + lastBox.height)).toBeGreaterThanOrEqual(SHADOW_REACH_PX.below);
  });
});
