import { expect, type Page, type Response, test } from '@playwright/test';
import { showsColor } from './helpers/canvas.ts';
import { resolveColor } from './helpers/computed-style.ts';
import { WRITING_FIXTURES } from './helpers/writing-fixtures.ts';

const { postWithEverything, plainPost } = WRITING_FIXTURES;

/** The push radius (CSS px) the demo is specified to have. */
const PUSH_RADIUS = 60;

const demo = (page: Page) => page.getByRole('figure').filter({ has: page.locator('canvas') });
const leaves = (page: Page) => demo(page).locator('canvas');
const circle = (page: Page) => demo(page).locator('.push-radius');
const button = (page: Page, name: 'Play' | 'Pause') => demo(page).getByRole('button', { name, exact: true });

/** What the demo's canvas shows right now. */
const picture = (page: Page) => leaves(page).evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());

interface Recorder {
  /** Where each leaf was drawn in the last frame (CSS px in the box). */
  leaves: { x: number; y: number }[];
  /** How many frames the demo has drawn. */
  frames: number;
  /** How long the leaves moved for in the last frame (s), by the frame's own time and at most the demo's longest step. */
  step: number;
}
const recorded = (page: Page) => page.evaluate(() => structuredClone((window as unknown as { demo: Recorder }).demo));

/** Records what the demo draws in `window.demo`. Every frame starts with clearRect(), and every leaf calls translate(). */
async function recordDrawing(page: Page) {
  await page.addInitScript(() => {
    const recorder: Recorder = { leaves: [], frames: 0, step: 0 };
    let last = 0;
    Object.defineProperty(window, 'demo', { value: recorder });
    const context = CanvasRenderingContext2D.prototype;
    const { clearRect, translate } = context;
    const isDemo = ({ canvas }: CanvasRenderingContext2D) => Boolean(canvas.closest('figure'));
    context.clearRect = function (...args) {
      if (isDemo(this)) {
        const now = Number(document.timeline.currentTime);
        recorder.step = Math.min((now - last) / 1000, 0.05);
        last = now;
        recorder.frames++;
        recorder.leaves = [];
      }
      return clearRect.apply(this, args);
    };
    context.translate = function (x, y) {
      if (isDemo(this)) recorder.leaves.push({ x, y });
      return translate.call(this, x, y);
    };
  });
}

async function openDemo(page: Page) {
  await recordDrawing(page);
  await page.goto(postWithEverything.path, { waitUntil: 'networkidle' });
  await leaves(page).scrollIntoViewIfNeeded();
  await expect.poll(async () => (await recorded(page)).leaves.length).toBeGreaterThan(0);
}

/** Waits for `count` animation frames. */
const frames = (page: Page, count: number) =>
  page.evaluate(async (left) => {
    for (let i = 0; i < left; i++) await new Promise(requestAnimationFrame);
  }, count);

async function box(page: Page) {
  const bounds = await leaves(page).boundingBox();
  if (!bounds) throw new Error('The demo has no box');
  return bounds;
}

async function expectStill(page: Page) {
  const before = await picture(page);
  await frames(page, 20);
  expect(await picture(page)).toBe(before);
}

test.describe('Push demo', () => {
  for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    test(`starts still, plays and pauses with reduced motion set to ${reducedMotion}`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion });
      await openDemo(page);
      const { leaves: drawn } = await recorded(page);
      expect(drawn.length).toBeGreaterThanOrEqual(10);
      expect(drawn.length).toBeLessThanOrEqual(15);
      await expectStill(page);

      await button(page, 'Play').click();
      const playing = await picture(page);
      await expect.poll(() => picture(page)).not.toBe(playing);

      await button(page, 'Pause').click();
      await expect(button(page, 'Play')).toBeVisible();
      await expectStill(page);
    });
  }

  test('the mouse pushes the leaves inside the circle, which is as large as the push reaches', async ({ page }) => {
    await openDemo(page);
    await button(page, 'Play').click();
    await expect(circle(page)).toHaveCount(0);

    // First, while no leaf glides from an earlier push: the pointer crosses the box at the height of one leaf after
    // another, 12 px a frame. It follows that leaf down, which would otherwise fall out of its way, most of all when
    // frames are slow. Leaves the circle reaches move faster than any fall, and the rest don't.
    const speeds = await page.evaluate(async (radius) => {
      const recorder = (window as unknown as { demo: Recorder }).demo;
      const canvas = document.querySelector<HTMLCanvasElement>('figure canvas');
      if (!canvas) throw new Error('No demo');
      const { left, top, width } = canvas.getBoundingClientRect();
      const nextFrame = () => new Promise(requestAnimationFrame);
      const fastest = { near: 0, far: 0 };
      /** Leaves the push may have reached: they keep gliding afterwards, so they never count as far again. */
      const reached = new Set<number>();
      for (let leaf = 0; leaf < 3; leaf++) {
        const inBox = (y: number) => Math.min(Math.max(y, 1), canvas.clientHeight - 1);
        let y = inBox(recorder.leaves[leaf].y);
        for (let x = 1; x < width; x += 12) {
          // At most 4 px a frame: faster than any fall, but no jump when the leaf starts over at the top
          y = inBox(y + Math.min(Math.max(recorder.leaves[leaf].y - y, -4), 4));
          canvas.dispatchEvent(new PointerEvent('pointermove', { clientX: left + x, clientY: top + y, bubbles: true }));
          const before = recorder.leaves;
          await nextFrame();
          const seconds = recorder.step;
          for (const [index, to] of recorder.leaves.entries()) {
            const from = before[index];
            const moved = Math.hypot(to.x - from.x, to.y - from.y);
            // The demo's frame may run after this one, with the pointer a step further
            if (Math.hypot(from.x - x, from.y - y) < radius + 30) reached.add(index);
            // A longer jump is a leaf starting over at another edge
            if (seconds < 0.008 || moved > 40) continue;
            const group = reached.has(index) ? 'near' : 'far';
            fastest[group] = Math.max(fastest[group], moved / seconds);
          }
        }
      }
      return fastest;
    }, PUSH_RADIUS);
    // Falling, drifting and swaying together stay under 75 px/s; a push reaches up to 250, less when frames are slow
    expect(speeds.near).toBeGreaterThan(100);
    expect(speeds.far).toBeLessThan(100);

    // Scrolled between two pushes, so a circle that ignored the scroll position would be off
    for (const scroll of [0, 60]) {
      await page.evaluate((top) => window.scrollBy({ top, behavior: 'instant' }), scroll);
      await frames(page, 3);
      const { x, y, width, height } = await box(page);
      const middle = { x: x + width / 2, y: y + height / 2 };
      await page.mouse.move(middle.x, middle.y);
      await expect(circle(page)).toBeVisible();
      await expect
        .poll(async () => {
          const ring = await circle(page).boundingBox();
          if (!ring) return Number.POSITIVE_INFINITY;
          const offBy = [
            ring.x - (middle.x - PUSH_RADIUS),
            ring.y - (middle.y - PUSH_RADIUS),
            ring.width - 2 * PUSH_RADIUS,
            ring.height - 2 * PUSH_RADIUS,
          ];
          return Math.max(...offBy.map(Math.abs));
        })
        .toBeLessThan(1);
    }

    await page.mouse.move(0, 0);
    await expect(circle(page)).toHaveCount(0);
  });

  for (const { screen, width } of [
    { screen: 'a phone', width: 360 },
    { screen: 'a wide screen', width: 1920 },
  ]) {
    test(`on ${screen}, leaves fall as fast as they do on a full page, without moving the text`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await openDemo(page);
      const after = page.getByText('This paragraph comes right after the push demo.');
      const textBefore = await after.boundingBox();
      await button(page, 'Play').click();
      await frames(page, 5);

      const speeds = await page.evaluate(async () => {
        const recorder = (window as unknown as { demo: Recorder }).demo;
        const nextFrame = () => new Promise(requestAnimationFrame);
        let seconds = 0;
        const fallen = recorder.leaves.map(() => 0);
        while (seconds < 1) {
          const before = recorder.leaves;
          await nextFrame();
          seconds += recorder.step;
          for (const [index, { y }] of recorder.leaves.entries()) fallen[index] += y > before[index].y ? y - before[index].y : 0;
        }
        return fallen.map((distance) => distance / seconds);
      });
      // Page-wide leaves cross an 800 px screen in 14 to 28 s: 29 to 57 px/s. Some leaves start over at the top meanwhile.
      expect(Math.max(...speeds)).toBeLessThan(65);
      expect(speeds.filter((speed) => speed > 25).length).toBeGreaterThan(speeds.length / 2);
      expect(await after.boundingBox()).toEqual(textBefore);
    });
  }

  test('draws nothing while it is scrolled off screen, and goes on when it is back', async ({ page }) => {
    await openDemo(page);
    await button(page, 'Play').click();
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await expect(leaves(page)).not.toBeInViewport();
    await frames(page, 5);
    const { frames: drawn } = await recorded(page);
    await frames(page, 20);
    expect((await recorded(page)).frames).toBe(drawn);

    await leaves(page).scrollIntoViewIfNeeded();
    await expect.poll(async () => (await recorded(page)).frames).toBeGreaterThan(drawn);
  });

  test('its leaves still fall after the demo was hidden for a while', async ({ page }) => {
    await openDemo(page);
    const { leaves: before } = await recorded(page);
    for (const display of ['none', '']) {
      await page.locator('figure:has(canvas)').evaluate((figure: HTMLElement, value) => {
        figure.style.display = value;
      }, display);
      await frames(page, 3);
    }
    await button(page, 'Play').click();
    await expect.poll(async () => (await recorded(page)).leaves.filter(({ y }, index) => y > before[index].y + 10).length).toBeGreaterThan(6);
  });

  for (const state of ['still', 'playing'] as const) {
    test(`its leaves follow the Color Scheme while ${state}`, async ({ page }) => {
      // Makes every leaf the first kind, a red one
      await page.addInitScript(() => {
        Math.random = () => 0.2;
      });
      await page.emulateMedia({ colorScheme: 'dark' });
      await openDemo(page);
      if (state === 'playing') await button(page, 'Play').click();
      await expect.poll(() => showsColor(leaves(page), '--leafRed')).toBe(true);
      const dark = await resolveColor(page, '--leafRed');

      await page.emulateMedia({ colorScheme: 'light' });
      await expect.poll(() => resolveColor(page, '--leafRed')).not.toBe(dark);
      await expect.poll(() => showsColor(leaves(page), '--leafRed')).toBe(true);
    });
  }

  test('the page-wide effect passes behind it', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await openDemo(page);
    const effect = page.locator('canvas.particle-field');
    await expect(effect).toHaveCount(1);
    // Clicks normally go through the effect; let it catch them, to see whether it is in front
    await effect.evaluate((canvas) => {
      canvas.style.pointerEvents = 'auto';
    });
    const { x, y, width, height } = await box(page);
    const inFront = await demo(page).evaluate((figure, point) => figure.contains(document.elementFromPoint(point.x, point.y)), {
      x: x + width / 2,
      y: y + height / 2,
    });
    expect(inFront).toBe(true);
    // Solid, so the effect doesn't show through
    expect(await demo(page).evaluate((element) => getComputedStyle(element).backgroundColor)).toMatch(/^rgb\(/);
  });

  test('its JavaScript loads only on a page that uses it', async ({ page }) => {
    const usesDemo = async (path: string) => {
      const scripts: Promise<string>[] = [];
      const collect = (response: Response) => {
        if (/\.js$/.test(new URL(response.url()).pathname)) scripts.push(response.text().catch(() => ''));
      };
      page.on('response', collect);
      await page.goto(path, { waitUntil: 'networkidle' });
      page.off('response', collect);
      return (await Promise.all(scripts)).some((script) => script.includes('push-radius'));
    };
    expect(await usesDemo(plainPost.path)).toBe(false);
    expect(await usesDemo('/about')).toBe(false);
    expect(await usesDemo(postWithEverything.path)).toBe(true);
  });
});

/** The middle of the circle in the box (CSS px), or null while there's none. */
async function circleInBox(page: Page) {
  return demo(page).evaluate((figure) => {
    const ring = figure.querySelector('.push-radius')?.getBoundingClientRect();
    const bounds = figure.querySelector('canvas')?.getBoundingClientRect();
    return ring && bounds ? { x: ring.x + ring.width / 2 - bounds.x, y: ring.y + ring.height / 2 - bounds.y } : null;
  });
}

/** Records the fastest a leaf moves (px/s) from now on, until the returned function reads it. */
async function recordTopSpeed(page: Page) {
  await page.evaluate(() => {
    const recorder = (window as unknown as { demo: Recorder }).demo;
    const result = { fastest: 0 };
    Object.assign(window, { speed: result });
    let before = recorder.leaves;
    requestAnimationFrame(function measure() {
      const seconds = recorder.step;
      for (const [index, { x, y }] of recorder.leaves.entries()) {
        const moved = Math.hypot(x - before[index].x, y - before[index].y);
        // A longer jump is a leaf starting over at another edge
        if (seconds > 0.008 && moved < 40) result.fastest = Math.max(result.fastest, moved / seconds);
      }
      before = recorder.leaves;
      requestAnimationFrame(measure);
    });
  });
  return () => page.evaluate(() => (window as unknown as { speed: { fastest: number } }).speed.fastest);
}

/** The fastest (px/s) the leaves of `gatherLeaves` fall and sway without a push. */
const UNPUSHED_SPEED = 55;

/** Makes every leaf fall down the box's middle, where the circle starts. */
async function gatherLeaves(page: Page) {
  await page.addInitScript(() => {
    Math.random = () => 0.5;
  });
}

test.describe('Push demo by keyboard', () => {
  test('the arrow keys move the circle and push the leaves, only while it plays and has focus', async ({ page }) => {
    await gatherLeaves(page);
    await openDemo(page);
    const scrolled = () => page.evaluate(() => window.scrollY);

    // Still: the arrow keys scroll the page
    await leaves(page).focus();
    const before = await scrolled();
    await page.keyboard.press('ArrowDown');
    await expect.poll(scrolled).toBeGreaterThan(before);
    await expect(circle(page)).toHaveCount(0);

    await button(page, 'Play').focus();
    await page.keyboard.press('Enter');
    const topSpeed = await recordTopSpeed(page);
    await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 300)));
    expect(await topSpeed()).toBeLessThan(UNPUSHED_SPEED * 1.1);
    await page.keyboard.press('Tab');
    await expect(leaves(page)).toBeFocused();
    await expect(circle(page)).toBeVisible();

    const playingAt = await scrolled();
    for (const [key, axis, direction] of [
      ['ArrowLeft', 'x', -1],
      ['ArrowRight', 'x', 1],
      ['ArrowUp', 'y', -1],
      ['ArrowDown', 'y', 1],
    ] as const) {
      const start = await circleInBox(page);
      if (!start) throw new Error('No circle');
      // Even the shortest press moves it
      await page.keyboard.press(key);
      await expect.poll(async () => (((await circleInBox(page))?.[axis] ?? 0) - start[axis]) * direction).toBeGreaterThan(4);
      // Holding it keeps it moving
      await page.keyboard.down(key);
      await expect.poll(async () => (((await circleInBox(page))?.[axis] ?? 0) - start[axis]) * direction).toBeGreaterThan(50);
      await page.keyboard.up(key);
      await frames(page, 3);
      const end = await circleInBox(page);
      await frames(page, 10);
      expect(await circleInBox(page)).toEqual(end);
    }
    // Leaves come past the middle every few seconds
    await expect(async () => {
      for (const key of ['ArrowLeft', 'ArrowRight']) {
        await page.keyboard.down(key);
        await frames(page, 15);
        await page.keyboard.up(key);
      }
      expect(await topSpeed()).toBeGreaterThan(UNPUSHED_SPEED * 1.4);
    }).toPass({ intervals: [0], timeout: 15_000 });
    expect(await scrolled()).toBe(playingAt);

    // It stops at the edge
    await page.keyboard.down('ArrowLeft');
    await page.keyboard.down('ArrowUp');
    await expect.poll(() => circleInBox(page).then((at) => at && Math.hypot(at.x, at.y))).toBeLessThan(1);
    await page.keyboard.up('ArrowLeft');
    await page.keyboard.up('ArrowUp');

    // Without focus, the arrow keys scroll the page again
    await page.keyboard.press('Shift+Tab');
    await expect(circle(page)).toHaveCount(0);
    await page.keyboard.press('ArrowDown');
    await expect.poll(scrolled).toBeGreaterThan(playingAt);
  });

  test('the arrow keys scroll the page while the focused demo is scrolled off screen', async ({ page }) => {
    await openDemo(page);
    await button(page, 'Play').click();
    await leaves(page).focus();
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await expect(leaves(page)).not.toBeInViewport();
    await frames(page, 5);
    await expect(leaves(page)).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  });

  test('the mouse taking over from the keys far away pushes nothing yet', async ({ page }) => {
    await gatherLeaves(page);
    await openDemo(page);
    await button(page, 'Play').click();
    await leaves(page).focus();
    await page.keyboard.down('ArrowLeft');
    await expect.poll(async () => (await circleInBox(page))?.x).toBe(0);
    await page.keyboard.up('ArrowLeft');

    const topSpeed = await recordTopSpeed(page);
    const { x, y } = await box(page);
    const [leaf] = (await recorded(page)).leaves;
    await page.mouse.move(x + leaf.x, y + leaf.y);
    await expect.poll(async () => (await circleInBox(page))?.x).toBeGreaterThan(100);
    await frames(page, 10);
    expect(await topSpeed()).toBeLessThan(UNPUSHED_SPEED * 1.1);
  });

  test('leaves shortcuts with an arrow key to the browser', async ({ page }) => {
    await openDemo(page);
    await button(page, 'Play').click();
    await leaves(page).focus();
    const taken = await leaves(page).evaluate((element) =>
      [{}, { altKey: true }, { ctrlKey: true }, { metaKey: true }, { shiftKey: true }].map(
        (modifier) => !element.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true, ...modifier })),
      ),
    );
    expect(taken).toEqual([true, false, false, false, false]);
  });

  test('shows a visible focus ring', async ({ page }) => {
    await openDemo(page);
    await button(page, 'Play').focus();
    await page.keyboard.press('Tab');
    await expect(leaves(page)).toBeFocused();
    expect(await leaves(page).evaluate((element) => getComputedStyle(element).outlineStyle)).toBe('solid');
  });
});

test.describe('Push demo by touch', () => {
  test.use({ hasTouch: true, viewport: { width: 412, height: 839 } });
  test.skip(({ browserName }) => browserName !== 'chromium', 'Only Chromium can send real touch gestures');

  test('a finger pushes the leaves, and a vertical swipe that starts on them scrolls the page', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await gatherLeaves(page);
    await openDemo(page);
    await leaves(page).evaluate((canvas) => canvas.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await button(page, 'Play').tap();
    const topSpeed = await recordTopSpeed(page);
    const { x, y, width, height } = await box(page);
    const scrolled = () => page.evaluate(() => window.scrollY);
    const start = await scrolled();

    const touch = await page.context().newCDPSession(page);
    const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: { x: number; y: number }[]) =>
      touch.send('Input.dispatchTouchEvent', { type, touchPoints });
    /** Swipes from the box's middle, 8 px a frame. */
    const swipe = async (stepX: number, stepY: number, steps: number) => {
      const at = { x: x + width / 2 - (stepX * steps) / 2, y: y + height / 2 };
      await send('touchStart', [at]);
      for (let step = 1; step <= steps; step++) {
        await send('touchMove', [{ x: at.x + stepX * step, y: at.y + stepY * step }]);
        await frames(page, 1);
      }
      return { x: at.x + stepX * steps - x, y: at.y + stepY * steps - y };
    };

    const finger = await swipe(8, 0, 30);
    await frames(page, 2);
    const ring = await circleInBox(page);
    expect(Math.hypot((ring?.x ?? 0) - finger.x, (ring?.y ?? 0) - finger.y)).toBeLessThan(2);
    await send('touchEnd', []);
    await expect(circle(page)).toHaveCount(0);

    // Leaves come past the middle every few seconds
    await expect(async () => {
      await swipe(8, 0, 30);
      await send('touchEnd', []);
      expect(await topSpeed()).toBeGreaterThan(UNPUSHED_SPEED * 1.4);
    }).toPass({ intervals: [0], timeout: 15_000 });
    expect(await scrolled()).toBe(start);

    await swipe(0, -8, 30);
    await send('touchEnd', []);
    await expect.poll(scrolled).toBeGreaterThan(start + 150);
    await expect(circle(page)).toHaveCount(0);
  });
});
