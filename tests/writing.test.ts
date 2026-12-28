import { expect, type Locator, type Page, test } from '@playwright/test';
import { expectWcagAA } from './helpers/axe.ts';
import { colorOf, resolveColor } from './helpers/computed-style.ts';
import { ACTIVE_CLASS, expectOnlyCurrentHeaderLink, FOOTER_NAV, HEADER_NAV, registerLayoutNavTests } from './helpers/layout-nav-tests.ts';
import { WRITING_FIXTURES } from './helpers/writing-fixtures.ts';

const { postWithEverything, plainPost, recentNote, posts, notes, newestFirst, draft, sharedTag, draftOnlyTag } = WRITING_FIXTURES;
const titlesOf = (pieces: readonly { title: string }[]) => pieces.map(({ title }) => title);

/** The page fits its width, while `block` is wider than its box and scrolls with the arrow keys. */
async function expectOnlyBlockScrolls(page: Page, block: Locator) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
  expect(await block.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true);
  await block.focus();
  await expect(block).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => block.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
}

const readingBar = (page: Page) => page.locator('.reading-progress');

/** Scrolls until the text's start is at the top of the window, or its end is at the bottom. */
async function scrollToText(page: Page, edge: 'start' | 'end') {
  await page.locator('.prose').evaluate((text, block) => text.scrollIntoView({ block, behavior: 'instant' }), edge);
}

/** How much of the window's width the bar fills, from 0 to 1. */
function filledShare(page: Page) {
  return readingBar(page).evaluate((bar) => bar.getBoundingClientRect().width / document.documentElement.clientWidth);
}

test.describe('Writing list', () => {
  registerLayoutNavTests({ path: '/writing', activeLink: 'Writing', hoverLink: 'Portfolio' });

  test('shows Posts as cards, then Notes as rows, newest first', async ({ page }) => {
    await page.goto('/writing');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Writing');
    await expect(page.getByRole('main').getByRole('heading', { level: 2 })).toHaveText(['Posts', 'Notes']);
    await expect(page.getByRole('region', { name: 'Posts' }).locator('.card h3')).toHaveText(titlesOf(posts));
    await expect(page.getByRole('region', { name: 'Notes' }).locator('li a')).toHaveText(titlesOf(notes));
    await expect(page.locator('.card').first()).toContainText('March 10, 2026');
    await expect(page.locator('.card').first()).toContainText('A fixture post with code');
  });

  test('leads from the header to a piece, to its Writing Tag and back', async ({ page }) => {
    await page.goto('/about', { waitUntil: 'networkidle' });
    await page.locator(HEADER_NAV).getByRole('link', { name: 'Writing', exact: true }).click();
    await expect(page).toHaveURL(/\/writing$/);

    await page.getByRole('link', { name: postWithEverything.title }).click();
    await expect(page).toHaveURL(new RegExp(`${postWithEverything.path}$`));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(postWithEverything.title);

    await page.getByRole('main').getByRole('link', { name: sharedTag.label, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${sharedTag.path}$`));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Writing about Svelte');
    await expect(page.locator('.card h3')).toHaveText([postWithEverything.title]);
    await expect(page.getByRole('region', { name: 'Notes' }).locator('li a')).toHaveText([recentNote.title]);

    await page.getByRole('link', { name: 'All writing' }).click();
    await expect(page).toHaveURL(/\/writing$/);
  });

  for (const path of [postWithEverything.path, sharedTag.path]) {
    test(`keeps the Writing links highlighted on ${path}`, async ({ page }) => {
      await page.goto(path);
      await expectOnlyCurrentHeaderLink(page, 'Writing');
      await expect(page.locator(FOOTER_NAV).getByRole('link', { name: 'Writing', exact: true })).toHaveClass(ACTIVE_CLASS);
    });
  }
});

test.describe('Writing drafts and wrong links', () => {
  for (const path of [draft.path, draftOnlyTag.path, '/writing/no-such-piece', '/writing/tags/no-such-tag', '/writing/tags']) {
    test(`${path} is the normal 404 page`, async ({ page }) => {
      const response = await page.goto(path);
      expect(response?.status()).toBe(404);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sorry page not found! 🤷🏼');
    });
  }

  for (const path of ['/writing', sharedTag.path, '/writing/rss.xml', '/sitemap.xml']) {
    test(`${path} does not mention the draft`, async ({ request }) => {
      const response = await request.get(path);
      expect(response.status()).toBe(200);
      expect(await response.text()).not.toMatch(/unfinished/i);
    });
  }
});

test.describe('A piece of writing', () => {
  test('says what kind it is and when it was published and updated', async ({ page }) => {
    // Settled first: WebKit lets the router's startup interrupt a second goto
    await page.goto(postWithEverything.path, { waitUntil: 'networkidle' });
    const header = page.locator('article header');
    await expect(header).toContainText('Post');
    await expect(header).toContainText('Published March 10, 2026');
    await expect(header).toContainText('Updated March 20, 2026');

    await page.goto(recentNote.path);
    await expect(header).toContainText('Note');
    await expect(header).not.toContainText('Updated');
  });

  test('describes itself to search engines and social apps', async ({ page }) => {
    // Settled first: WebKit lets the router's startup interrupt a second goto
    await page.goto(postWithEverything.path, { waitUntil: 'networkidle' });
    await expect(page).toHaveTitle(`${postWithEverything.title} | Bradley Shellnut`);
    await expect(page.locator('meta[property="og:type"]')).toHaveAttribute('content', 'article');
    await expect(page.locator('meta[property="article:published_time"]')).toHaveAttribute('content', '2026-03-10');
    await expect(page.locator('meta[property="article:modified_time"]')).toHaveAttribute('content', '2026-03-20');
    const image = await page.locator('meta[property="og:image"]').getAttribute('content');
    expect(new URL(image ?? '').searchParams.get('page')).toBe(postWithEverything.title);

    const signed = new URL(image ?? '');
    const rendered = await page.request.get(signed.href);
    expect(rendered.status()).toBe(200);
    expect(rendered.headers()['content-type']).toBe('image/png');
    signed.searchParams.set('page', 'Something official');
    expect((await page.request.get(signed.href)).status()).toBe(404);

    await page.goto(recentNote.path);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', 'This opening text describes the note.');
  });

  test('runs live components', async ({ page }) => {
    await page.goto(postWithEverything.path, { waitUntil: 'networkidle' });
    const button = page.getByRole('button', { name: /^Clicked/ });
    await button.click();
    await expect(button).toHaveText('Clicked 1 times');
  });

  test('gives every heading a link to itself', async ({ page }) => {
    await page.goto(postWithEverything.path);
    await page.getByRole('heading', { name: 'A live demo' }).getByRole('link').click();
    await expect(page).toHaveURL(/#a-live-demo$/);
    await expect(page.locator('#a-live-demo')).toBeInViewport();
  });

  test('serves images at several widths, with their size and alt text', async ({ page }) => {
    await page.goto(postWithEverything.path);
    const image = page.getByRole('img', { name: "A wedding website's home page" });
    await expect(image).toHaveAttribute('width', /^\d+$/);
    await expect(image).toHaveAttribute('height', /^\d+$/);
    const srcset = (await page.locator('.prose picture source').first().getAttribute('srcset')) ?? '';
    expect(srcset.match(/ \d+w/g)?.length ?? 0).toBeGreaterThan(1);
  });

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`colors code in the ${colorScheme} scheme`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await page.goto(postWithEverything.path);
      const colors = await page
        .locator('pre')
        .first()
        .evaluate((pre) => ['comment', 'keyword', 'string', 'function'].map((type) => getComputedStyle(pre.querySelector(`.${type}`) ?? pre).color));
      expect(new Set(colors).size).toBe(4);
    });
  }

  test('on a phone, long code scrolls inside its block, by keyboard too, and the page does not', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto(postWithEverything.path, { waitUntil: 'networkidle' });
    await expectOnlyBlockScrolls(page, page.locator('pre').first());
  });

  test('lines up a multi-line formula at its equals signs', async ({ page }) => {
    await page.goto(postWithEverything.path);
    const rows = await page
      .locator('.prose mtr')
      .filter({ has: page.locator('mtd:nth-child(2)') })
      .evaluateAll((rows) =>
        rows.map((row) => {
          const [left, right] = [...row.children].map((cell) => cell.firstElementChild ?? cell);
          return { leftEnds: left.getBoundingClientRect().right, rightStarts: right.getBoundingClientRect().left };
        }),
      );
    expect(rows).toHaveLength(2);
    expect(Math.abs(rows[0].leftEnds - rows[1].leftEnds)).toBeLessThan(1);
    expect(Math.abs(rows[0].rightStarts - rows[1].rightStarts)).toBeLessThan(1);
  });

  test('keeps the line spacing of a paragraph with inline math', async ({ page }) => {
    await page.goto(postWithEverything.path);
    const paragraph = page.locator('.prose > p', { hasText: 'Inline math' });
    await expect(paragraph.locator('math')).toHaveCount(5);
    const { height, lineHeight } = await paragraph.evaluate((p) => ({
      height: p.getBoundingClientRect().height,
      lineHeight: Number.parseFloat(getComputedStyle(p).lineHeight),
    }));
    const lines = Math.round(height / lineHeight);
    expect(lines).toBeGreaterThan(1);
    expect(Math.abs(height - lines * lineHeight)).toBeLessThan(2);
  });

  test('keeps accents close to their letter', async ({ page }) => {
    await page.goto(postWithEverything.path, { waitUntil: 'networkidle' });
    const { accentTop, letterTop, size } = await page
      .locator('.prose mover')
      .first()
      .evaluate((accented) => {
        const [letter, accent] = accented.children;
        return {
          accentTop: accent.getBoundingClientRect().top,
          letterTop: letter.getBoundingClientRect().top,
          size: Number.parseFloat(getComputedStyle(accented).fontSize),
        };
      });
    expect(letterTop - accentTop).toBeLessThan(size * 0.5);
  });

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`gives formulas the color of the text around them in the ${colorScheme} scheme`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await page.goto(postWithEverything.path);
      const textColor = await colorOf(page.locator('.prose > p').first());
      const formulas = page.locator('.prose math');
      const colors = await formulas.evaluateAll((all) => all.map((formula) => getComputedStyle(formula).color));
      expect(new Set(colors)).toEqual(new Set([textColor]));
    });
  }

  test('downloads no math font for a piece without math', async ({ page }) => {
    const fonts: string[] = [];
    page.on('request', (request) => {
      if (/math.*\.woff2/i.test(request.url())) fonts.push(request.url());
    });
    await page.goto(plainPost.path, { waitUntil: 'networkidle' });
    await expect(page.locator('.prose')).toBeVisible();
    expect(fonts).toEqual([]);
  });

  test('has a math font for devices without one', async ({ page }) => {
    await page.goto(plainPost.path, { waitUntil: 'networkidle' });
    // Asked for by name, since a device with its own math font never downloads it
    const loaded = await page.evaluate(async () => (await document.fonts.load('16px "Fira Math"')).map(({ status }) => status));
    expect(loaded).toEqual(['loaded']);
  });

  test('stretches brackets around tall math', async ({ page }) => {
    await page.goto(postWithEverything.path, { waitUntil: 'networkidle' });
    const binomial = page.locator('.prose mrow', { has: page.locator('> mfrac[linethickness="0px"]') }).last();
    const { bracket, content } = await binomial.evaluate((row) => ({
      bracket: row.querySelector('mo')?.getBoundingClientRect().height ?? 0,
      content: row.querySelector('mfrac')?.getBoundingClientRect().height ?? Number.POSITIVE_INFINITY,
    }));
    expect(bracket).toBeGreaterThan(content * 0.8);
  });

  test('on a phone, a long formula scrolls inside its block, by keyboard too, and the page does not', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(postWithEverything.path, { waitUntil: 'networkidle' });
    const formula = page.locator('.prose [tabindex="0"]', { has: page.locator('math') }).last();
    // Its start is in view, not cut off by centering
    const startOffset = await formula.evaluate(
      (block) => (block.querySelector('mo')?.getBoundingClientRect().left ?? 0) - block.getBoundingClientRect().left,
    );
    expect(startOffset).toBeGreaterThanOrEqual(0);
    await expectOnlyBlockScrolls(page, formula);
  });
});

test.describe('Reading progress', () => {
  for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    test(`fills from the start of a Post's text to its end, with reduced motion set to ${reducedMotion}`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion });
      await page.goto(postWithEverything.path, { waitUntil: 'networkidle' });
      await expect.poll(() => filledShare(page)).toBe(0);

      await scrollToText(page, 'start');
      await expect.poll(() => filledShare(page)).toBeLessThan(0.01);

      await page.locator('.prose').evaluate((text) => {
        const { top, height } = text.getBoundingClientRect();
        window.scrollBy({ top: top + (height - window.innerHeight) / 2, behavior: 'instant' });
      });
      await expect.poll(() => filledShare(page)).toBeCloseTo(0.5, 1);

      await scrollToText(page, 'end');
      await expect.poll(() => filledShare(page)).toBeGreaterThan(0.99);

      await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
      await expect.poll(() => filledShare(page)).toBeGreaterThan(0.99);

      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      await expect.poll(() => filledShare(page)).toBe(0);
    });
  }

  test('stays empty on a Post too short to scroll', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 2000 });
    await page.goto(plainPost.path, { waitUntil: 'networkidle' });
    expect(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight)).toBe(true);
    expect(await filledShare(page)).toBe(0);
  });

  test('is never partly full when the text fits in the window but the page scrolls', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 300 });
    await page.goto(plainPost.path, { waitUntil: 'networkidle' });
    expect(await page.locator('.prose').evaluate((text) => text.clientHeight < window.innerHeight)).toBe(true);
    const furthest = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
    const shares: number[] = [];
    for (let top = 0; top <= furthest; top += 20) {
      await page.evaluate(async (top) => {
        window.scrollTo({ top, behavior: 'instant' });
        // The bar follows in the next frame
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      }, top);
      shares.push(await filledShare(page));
    }
    expect(shares.length).toBeGreaterThan(1);
    expect(shares[0]).toBe(0);
    // Such text has no distance to measure: Chromium and Firefox fill the bar at once, WebKit leaves it empty
    expect(shares.filter((share) => share !== 0 && share !== 1)).toEqual([]);
  });

  for (const path of [recentNote.path, '/writing', sharedTag.path, '/', '/articles/1']) {
    test(`is not on ${path}`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole('main')).toBeVisible();
      await expect(readingBar(page)).toHaveCount(0);
    });
  }

  test('is hidden from assistive technology and lets clicks through', async ({ page }) => {
    await page.goto(postWithEverything.path, { waitUntil: 'networkidle' });
    await expect(readingBar(page)).toHaveAttribute('aria-hidden', 'true');
    await scrollToText(page, 'end');
    await expect.poll(() => filledShare(page)).toBeGreaterThan(0.99);
    const barIsHit = await readingBar(page).evaluate((bar) => {
      const { left, top, width, height } = bar.getBoundingClientRect();
      return document.elementFromPoint(left + width / 2, top + height / 2) === bar;
    });
    expect(barIsHit).toBe(false);
  });

  test("sits at the window's edge, and makes way there for the page loading bar", async ({ page }) => {
    await page.goto(postWithEverything.path, { waitUntil: 'networkidle' });
    await scrollToText(page, 'end');
    await expect(readingBar(page)).toBeVisible();
    expect(await readingBar(page).evaluate((bar) => bar.getBoundingClientRect().top)).toBe(0);
    // Never answered, so the loading bar stays
    await page.route('**/__data.json*', () => {});
    await page.getByRole('link', { name: 'All writing' }).click();
    await expect(page.locator('.progress')).toBeVisible();
    await expect(readingBar(page)).toBeHidden();
  });

  test('shows nothing in browsers without scroll-driven animations', async ({ page }) => {
    // Every browser under test has them, so the feature query in the page's inline styles is made to fail
    let failedQueries = 0;
    await page.route(`**${postWithEverything.path}`, async (route) => {
      const response = await route.fetch();
      const html = (await response.text()).replaceAll('@supports (animation-timeline: view())', () => {
        failedQueries += 1;
        return '@supports (not-a-property: none)';
      });
      await route.fulfill({ response, body: html });
    });
    await page.goto(postWithEverything.path, { waitUntil: 'networkidle' });
    expect(failedQueries).toBeGreaterThan(0);
    await scrollToText(page, 'end');
    await expect(readingBar(page)).toBeHidden();
    await expect(page.locator('.prose')).toBeVisible();
  });
});

test.describe('Reading progress without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('still follows the text', async ({ page }) => {
    await page.goto(postWithEverything.path);
    await expect.poll(() => filledShare(page)).toBe(0);
    await scrollToText(page, 'end');
    await expect.poll(() => filledShare(page)).toBeGreaterThan(0.99);
  });
});

const backToTop = (page: Page) => page.getByRole('link', { name: 'Back to top' });
const scrollY = (page: Page) => page.evaluate(() => window.scrollY);

/** Scrolls at once, whatever the page's own scroll behavior, to a number of window heights from the top. */
async function scrollToScreens(page: Page, screens: number) {
  await page.evaluate((count) => window.scrollTo({ top: count * window.innerHeight, behavior: 'instant' }), screens);
}

/** The main content starts at the top of the window and has focus. */
async function expectAtTop(page: Page) {
  await expect.poll(() => page.locator('main').evaluate((main) => Math.abs(main.getBoundingClientRect().top))).toBeLessThan(2);
  await expect(page.locator('main')).toBeFocused();
  await expect(backToTop(page)).toBeHidden();
}

/** Uses the link from two screens down and returns the scroll positions seen strictly between there and the top. */
async function positionsOnTheWayUp(page: Page) {
  await scrollToScreens(page, 2);
  const start = await scrollY(page);
  await expect(backToTop(page)).toBeVisible();
  await page.evaluate(() => {
    const positions: number[] = [];
    Object.assign(window, { scrollPositions: positions });
    window.addEventListener('scroll', () => positions.push(window.scrollY));
  });
  await backToTop(page).click();
  await expectAtTop(page);
  const end = await scrollY(page);
  const positions = await page.evaluate(() => (window as unknown as { scrollPositions: number[] }).scrollPositions);
  return positions.filter((y) => y < start - 10 && y > end + 10);
}

/** Safari's Tab skips links unless Option is held. */
const tabKey = (browserName: string) => (browserName === 'webkit' ? 'Alt+Tab' : 'Tab');

async function expectTabContinuesFromTop(page: Page, browserName: string) {
  await page.keyboard.press(tabKey(browserName));
  await expect(page.locator('article header').getByRole('link').first()).toBeFocused();
}

test.describe('Back to top', () => {
  test('appears after a screen of scrolling and hides again at the top', async ({ page }) => {
    await page.goto(postWithEverything.path, { waitUntil: 'networkidle' });
    await expect(backToTop(page)).toBeHidden();
    await scrollToScreens(page, 0.9);
    await expect(backToTop(page)).toBeHidden();

    await scrollToScreens(page, 1.1);
    await expect(backToTop(page)).toBeInViewport({ ratio: 1 });
    await scrollToScreens(page, 0);
    await expect(backToTop(page)).toBeHidden();
  });

  test('is on Notes too', async ({ page }) => {
    // Low enough for the fixture Note to be more than two screens long
    await page.setViewportSize({ width: 360, height: 240 });
    await page.goto(recentNote.path, { waitUntil: 'networkidle' });
    await expect(backToTop(page)).toBeHidden();
    await scrollToScreens(page, 1.1);
    await expect(backToTop(page)).toBeInViewport({ ratio: 1 });
  });

  for (const { screen, width, visibleWords } of [
    { screen: 'phone', width: 360, visibleWords: 'top' },
    { screen: 'wide screen', width: 1280, visibleWords: 'Back to top' },
  ]) {
    test(`on a ${screen} it reads "${visibleWords}", and is named "Back to top"`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(postWithEverything.path, { waitUntil: 'networkidle' });
      await scrollToScreens(page, 1.1);
      await expect(backToTop(page)).toHaveAccessibleName(/^back to top$/i);
      const prefix = await backToTop(page).getByText('Back to', { exact: true }).boundingBox();
      expect((prefix?.width ?? 0) > 1).toBe(visibleWords === 'Back to top');
    });
  }

  for (const { length, height, scrolls } of [
    { length: 'too short to scroll', height: 2000, scrolls: false },
    { length: 'that scrolls less than a screen', height: 500, scrolls: true },
  ]) {
    test(`never shows on a Post ${length}`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height });
      await page.goto(plainPost.path, { waitUntil: 'networkidle' });
      await scrollToScreens(page, 5);
      expect((await scrollY(page)) > 0).toBe(scrolls);
      await expect(backToTop(page)).toBeHidden();
    });
  }

  test('while hidden, Tab skips it', async ({ page, browserName }) => {
    await page.goto(postWithEverything.path, { waitUntil: 'networkidle' });
    const lastLink = page.getByRole('link', { name: 'All writing' });
    await lastLink.evaluate((link) => link.focus({ preventScroll: true }));
    await expect(backToTop(page)).toBeHidden();
    await page.keyboard.press(tabKey(browserName));
    await expect(page.locator('footer').getByRole('link').first()).toBeFocused();
  });

  test('a click scrolls smoothly to the top, and Tab continues from there', async ({ page, browserName }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto(postWithEverything.path, { waitUntil: 'networkidle' });
    // Twice: the second time, the address already ends in the link's hash
    expect((await positionsOnTheWayUp(page)).length).toBeGreaterThan(2);
    expect((await positionsOnTheWayUp(page)).length).toBeGreaterThan(2);
    await expectTabContinuesFromTop(page, browserName);
  });

  for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    test(`returns to the top from the footer every time, with reduced motion set to ${reducedMotion}`, async ({ page, browserName }) => {
      await page.emulateMedia({ reducedMotion });
      await page.goto(postWithEverything.path, { waitUntil: 'networkidle' });
      // From the second time on, the address already ends in the link's hash
      for (let time = 1; time <= 3; time++) {
        await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
        await expect(page.locator('footer')).toBeInViewport();
        await backToTop(page).click();
        await expectAtTop(page);
      }
      await expectTabContinuesFromTop(page, browserName);
    });
  }

  test('the keyboard reaches it, with a visible focus ring, and Enter returns to the top', async ({ page, browserName }) => {
    await page.goto(postWithEverything.path, { waitUntil: 'networkidle' });
    await scrollToScreens(page, 2);
    await page.getByRole('link', { name: 'All writing' }).focus();
    await page.keyboard.press(tabKey(browserName));
    await expect(backToTop(page)).toBeFocused();
    await expect(backToTop(page)).toHaveCSS('outline-style', 'solid');
    await expect(backToTop(page)).toHaveCSS('outline-color', await resolveColor(page, '--focusRing'));
    await page.keyboard.press('Enter');
    await expectAtTop(page);
    await expectTabContinuesFromTop(page, browserName);
  });

  test('with reduced motion, the page jumps', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(postWithEverything.path, { waitUntil: 'networkidle' });
    expect(await positionsOnTheWayUp(page)).toEqual([]);
  });

  test('Back returns to where the reader was, then to the page before', async ({ page }) => {
    // Full page loads: the view transition after an in-site one ignores clicks until it ends
    await page.goto('/writing', { waitUntil: 'networkidle' });
    await page.goto(postWithEverything.path, { waitUntil: 'networkidle' });
    await scrollToScreens(page, 2);
    const before = await scrollY(page);
    await backToTop(page).click();
    await expectAtTop(page);
    await expect(page).toHaveURL(/#main-content$/);

    await page.goBack();
    await expect.poll(async () => Math.abs((await scrollY(page)) - before)).toBeLessThan(2);
    await expect(page).toHaveURL(new RegExp(`${postWithEverything.path}$`));
    await page.goBack();
    await expect(page).toHaveURL(/\/writing$/);
  });

  for (const { name, width, height } of [
    { name: 'on a 360 px phone', width: 360, height: 800 },
    { name: 'at 200% zoom', width: 640, height: 400 },
    { name: 'on a tablet', width: 820, height: 1180 },
    { name: 'on a screen just wide enough for its words', width: 1100, height: 800 },
    { name: 'on a wide screen', width: 1920, height: 1080 },
  ]) {
    test(`never covers text or the footer ${name}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto(postWithEverything.path, { waitUntil: 'networkidle' });
      const lastScreen = await page.evaluate(() => (document.documentElement.scrollHeight - window.innerHeight) / window.innerHeight);
      for (const screens of [1.1, (1.1 + lastScreen) / 2, lastScreen]) {
        await scrollToScreens(page, screens);
        const box = await backToTop(page).evaluate((link) => {
          const { left, right, bottom, width, height } = link.getBoundingClientRect();
          const rest = [...document.querySelectorAll('article > :not(.back-to-top)')];
          return {
            width,
            height,
            fromText: left - Math.max(...rest.map((element) => element.getBoundingClientRect().right)),
            fromEdge: document.documentElement.clientWidth - right,
            fromFooter: (document.querySelector('footer')?.getBoundingClientRect().top ?? 0) - bottom,
          };
        });
        expect(box.width).toBeGreaterThanOrEqual(44);
        expect(box.height).toBeGreaterThanOrEqual(44);
        expect(box.fromText).toBeGreaterThan(0);
        expect(box.fromEdge).toBeGreaterThanOrEqual(0);
        expect(box.fromFooter).toBeGreaterThanOrEqual(0);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
    });
  }

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`meets WCAG 2.2 AA while shown in the ${colorScheme} scheme`, async ({ page }) => {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await page.goto(postWithEverything.path, { waitUntil: 'networkidle' });
      await scrollToScreens(page, 1.1);
      await expect(backToTop(page)).toBeVisible();
      await expectWcagAA(page);
    });
  }
});

test.describe('Back to top by touch', () => {
  test.use({ hasTouch: true, viewport: { width: 360, height: 800 } });

  test('a tap returns to the top', async ({ page }) => {
    await page.goto(postWithEverything.path, { waitUntil: 'networkidle' });
    await scrollToScreens(page, 2);
    await backToTop(page).tap();
    await expectAtTop(page);
  });
});

test.describe('Back to top without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('appears after scrolling and returns to the top', async ({ page }) => {
    await page.goto(postWithEverything.path);
    await expect(backToTop(page)).toBeHidden();
    await scrollToScreens(page, 2);
    await backToTop(page).click();
    await expectAtTop(page);
  });
});

test.describe('Math without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('is MathML, which screen readers can read', async ({ page }) => {
    await page.goto(postWithEverything.path);
    const formulas = page.locator('.prose').getByRole('math');
    await expect(formulas).toHaveCount(7);
    await expect(formulas.filter({ has: page.locator('mfrac') }).first()).toBeVisible();
  });
});

test.describe('Writing feed', () => {
  test('is valid XML with every published piece, newest first', async ({ page, request }) => {
    const response = await request.get('/writing/rss.xml');
    expect(response.headers()['content-type']).toContain('application/rss+xml');
    const xml = await response.text();

    await page.goto('/about');
    // The browser's own XML parser, which rejects anything malformed
    const { errors, titles } = await page.evaluate((source) => {
      const feed = new DOMParser().parseFromString(source, 'application/xml');
      return {
        errors: feed.querySelectorAll('parsererror').length,
        titles: [...feed.querySelectorAll('item > title')].map((title) => title.textContent),
      };
    }, xml);
    expect(errors).toBe(0);
    expect(titles).toEqual(titlesOf(newestFirst));
  });

  test('the sitemap is valid XML too', async ({ page, request }) => {
    const xml = await (await request.get('/sitemap.xml')).text();
    await page.goto('/about');
    const errors = await page.evaluate(
      (source) => new DOMParser().parseFromString(source, 'application/xml').querySelectorAll('parsererror').length,
      xml,
    );
    expect(errors).toBe(0);
    for (const { path } of newestFirst) expect(xml).toContain(`${path}</loc>`);
  });

  test('is advertised on every page and linked from the list', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    await expect(page.locator('head link[rel="alternate"][type="application/rss+xml"]')).toHaveAttribute('href', '/writing/rss.xml');
    await page.goto('/writing');
    await expect(page.getByRole('link', { name: 'RSS feed' })).toHaveAttribute('href', '/writing/rss.xml');
  });
});
