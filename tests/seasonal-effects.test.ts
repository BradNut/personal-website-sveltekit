import { expect, type Page, test } from '@playwright/test';
import { MAX_FRAME_STEP } from '../src/lib/components/seasonal/particle-physics.ts';
import { scriptHash } from '../src/lib/constants/csp-directives.ts';
import { EFFECT_CHOICE_STORAGE_KEY } from '../src/lib/constants/seasonal-effects.ts';
import { HALLOWEEN_ACCENT_SCRIPT } from '../src/lib/shared/halloween-accent-script.ts';
import { expectWcagAA } from './helpers/axe.ts';
import { resolveColor } from './helpers/computed-style.ts';

/** The effect in season on the date the e2e app server is pinned to (E2E_SEASON_DATE, in December). */
const IN_SEASON = 'snow';

type Label = 'Seasonal' | 'Snow' | 'Autumn leaves' | 'Halloween' | 'Off';

const trigger = (page: Page) => page.locator('header').getByRole('button', { name: /^Effects: / });
const field = (page: Page) => page.locator('canvas.particle-field');
const storedChoice = (page: Page) => page.evaluate((key) => localStorage.getItem(key), EFFECT_CHOICE_STORAGE_KEY);

/** Opens the effects menu and picks an Effect Choice by its visible label. */
async function choose(page: Page, label: Label) {
  await trigger(page).click();
  await page.getByRole('menuitemradio', { name: label }).click();
  await expect(page.getByRole('menu')).toBeHidden();
}

async function expectRunning(page: Page, effect: string) {
  await expect(field(page)).toHaveCount(1);
  await expect(field(page)).toHaveAttribute('data-effect', effect);
  // The class is added once the animation starts, after the browser goes idle
  await expect(field(page)).toHaveClass(/\brunning\b/);
}

/** Serves pages as the server renders them between seasons: its date is fixed when it's built. */
async function betweenSeasons(page: Page) {
  await page.route('**/about', async (route) => {
    const response = await route.fetch();
    const html = await response.text();
    const offSeason = html.replace(/seasonalEffect:"\w+"/, 'seasonalEffect:null').replace(/<canvas class="particle-field.*?<\/canvas>/, '');
    expect(offSeason).toContain('seasonalEffect:null');
    await route.fulfill({ response, body: offSeason });
  });
}

/** Whether anything is drawn on the canvas. */
const hasDrawing = (page: Page) =>
  field(page).evaluate((canvas: HTMLCanvasElement) => {
    const pixels = canvas.getContext('2d')?.getImageData(0, 0, canvas.width, canvas.height).data ?? [];
    return pixels.some((value) => value > 0);
  });

test.describe('Seasonal effects', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    // Wait for hydration: the menu only works once the client has loaded
    await page.goto('/about', { waitUntil: 'networkidle' });
  });

  test('the effect in season shows by default', async ({ page }) => {
    await expect(trigger(page)).toHaveAccessibleName('Effects: Seasonal');
    await expectRunning(page, IN_SEASON);
    await expect(field(page)).toHaveAttribute('aria-hidden', 'true');
  });

  test('the menu lists every choice with only Seasonal checked, outside the nav', async ({ page }) => {
    await expect(page.locator('nav').getByRole('button')).toHaveCount(0);
    await trigger(page).click();
    await expect(page.getByRole('menuitemradio')).toHaveText(['Seasonal', 'Snow', 'Autumn leaves', 'Halloween', 'Off']);
    await expect(page.getByRole('menuitemradio', { checked: true })).toHaveText(['Seasonal']);
  });

  test('picking another choice moves the check to it', async ({ page }) => {
    await choose(page, 'Autumn leaves');
    await expect(trigger(page)).toHaveAccessibleName('Effects: Autumn leaves');
    await trigger(page).click();
    await expect(page.getByRole('menuitemradio', { checked: true })).toHaveText(['Autumn leaves']);
  });

  for (const [label, effect] of [
    ['Snow', 'snow'],
    ['Autumn leaves', 'leaves'],
  ] as const) {
    test(`${label} shows whatever the date, lets clicks through and survives a reload`, async ({ page }) => {
      await choose(page, label);
      await expectRunning(page, effect);
      await expect.poll(() => hasDrawing(page)).toBe(true);
      expect(await storedChoice(page)).toBe(effect);

      await page.reload({ waitUntil: 'networkidle' });
      await expect(trigger(page)).toHaveAccessibleName(`Effects: ${label}`);
      await expectRunning(page, effect);

      expect(await field(page).evaluate((el) => getComputedStyle(el).pointerEvents)).toBe('none');
      // A click on a link under the canvas would fail if the canvas caught it
      await page.locator('footer').getByRole('link', { name: 'Uses' }).click();
      await expect(page).toHaveURL(/\/uses$/);
      await expectRunning(page, effect);
    });
  }

  test('Off stops every effect and is remembered on the next load', async ({ page }) => {
    await choose(page, 'Off');
    await expect(field(page)).toHaveCount(0);
    expect(await storedChoice(page)).toBe('off');

    await page.reload({ waitUntil: 'networkidle' });
    await expect(trigger(page)).toHaveAccessibleName('Effects: Off');
    await expect(field(page)).toHaveCount(0);
  });

  test('Seasonal brings the effect in season back after Off', async ({ page }) => {
    await choose(page, 'Off');
    await choose(page, 'Seasonal');
    await expectRunning(page, IN_SEASON);
    expect(await storedChoice(page)).toBe('seasonal');
  });

  test('snow turned off with the old toggle comes back as Off', async ({ page }) => {
    await page.evaluate(() => localStorage.setItem('snow-choice', 'off'));
    await page.reload({ waitUntil: 'networkidle' });
    await expect(trigger(page)).toHaveAccessibleName('Effects: Off');
    await expect(field(page)).toHaveCount(0);
  });

  test('an unknown remembered value falls back to Seasonal', async ({ page }) => {
    await page.evaluate((key) => localStorage.setItem(key, 'sideways'), EFFECT_CHOICE_STORAGE_KEY);
    await page.reload({ waitUntil: 'networkidle' });
    await expect(trigger(page)).toHaveAccessibleName('Effects: Seasonal');
  });

  test('works with the keyboard', async ({ page }) => {
    await trigger(page).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('menuitemradio', { name: 'Seasonal' })).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await expect(page.getByRole('menuitemradio', { name: 'Autumn leaves' })).toBeFocused();
    await page.keyboard.press('Enter');

    await expect(page.getByRole('menu')).toBeHidden();
    await expect(trigger(page)).toBeFocused();
    await expect(trigger(page)).toHaveAccessibleName('Effects: Autumn leaves');
  });

  test('reduced motion shows no effect and hides the menu, even when it changes after load', async ({ page }) => {
    await choose(page, 'Snow');
    await expect(field(page)).toHaveCount(1);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(field(page)).toHaveCount(0);
    await expect(trigger(page)).toBeHidden();

    await page.reload({ waitUntil: 'networkidle' });
    await expect(field(page)).toHaveCount(0);
    await expect(trigger(page)).toBeHidden();
  });

  test('an open menu closes when the reader turns reduced motion on', async ({ page }) => {
    await trigger(page).click();
    await expect(page.getByRole('menu')).toBeVisible();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.getByRole('menu')).toBeHidden();
  });

  test('sends an Effect Change event with the choice', async ({ page }) => {
    await page.addInitScript(() => {
      const calls: unknown[] = [];
      Object.defineProperty(window, 'umami', { value: { track: (...args: unknown[]) => calls.push(args) } });
      Object.defineProperty(window, 'umamiCalls', { value: calls });
    });
    await page.reload({ waitUntil: 'networkidle' });
    await choose(page, 'Off');

    expect(await page.evaluate(() => (window as unknown as { umamiCalls: unknown[] }).umamiCalls)).toEqual([['Effect Change', { effect: 'off' }]]);
  });

  for (const colorScheme of ['dark', 'light'] as const) {
    test(`the open menu meets WCAG 2.2 AA in the ${colorScheme} scheme`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await trigger(page).click();
      await expect(page.getByRole('menu')).toBeVisible();
      await expectWcagAA(page);
    });
  }
});

test.describe('Between seasons', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await betweenSeasons(page);
    await page.goto('/about', { waitUntil: 'networkidle' });
  });

  test('Seasonal shows nothing and the menu still works', async ({ page }) => {
    await expect(trigger(page)).toHaveAccessibleName('Effects: Seasonal');
    await expect(field(page)).toHaveCount(0);

    await choose(page, 'Autumn leaves');
    await expectRunning(page, 'leaves');
    await choose(page, 'Seasonal');
    await expect(field(page)).toHaveCount(0);
  });
});

/** What recordParticles() keeps on the page's window: the fastest any particle moved (px/s), and where each one is. */
type Recorder = { topSpeed: number; particles: number[][] };

/** Records the particles' positions and top speed on the page's window, from what the canvas draws each frame. */
async function recordParticles(page: Page) {
  await page.addInitScript((maxStep) => {
    const recorder = window as unknown as Recorder;
    recorder.topSpeed = 0;
    recorder.particles = [];
    let previous: { time: number; at: number[][] } | undefined;
    let current = { time: 0, at: [] as number[][] };
    const context = CanvasRenderingContext2D.prototype;
    const { clearRect, arc, translate } = context;
    const isField = ({ canvas }: CanvasRenderingContext2D) => canvas.classList.contains('particle-field');

    // Every frame starts by clearing the field
    context.clearRect = function (...args) {
      if (isField(this)) {
        // Particles never move more than one capped step per frame, however long the frame took
        const seconds = Math.min((current.time - (previous?.time ?? 0)) / 1000, maxStep);
        for (const [index, [x, y]] of current.at.entries()) {
          const [lastX, lastY] = previous?.at[index] ?? [x, y];
          const distance = Math.hypot(x - lastX, y - lastY);
          // A longer jump is a particle starting over at another edge
          if (seconds > 0.008 && distance < 40) recorder.topSpeed = Math.max(recorder.topSpeed, distance / seconds);
        }
        previous = current;
        recorder.particles = current.at;
        // The frame's own timestamp, which the particles move by: on a busy machine it's drawn later than that
        current = { time: Number(document.timeline.currentTime), at: [] };
      }
      return clearRect.apply(this, args);
    };
    // Snow is drawn with arc(), leaves and acorns with translate()
    context.arc = function (...args) {
      if (isField(this)) current.at.push([args[0], args[1]]);
      return arc.apply(this, args);
    };
    context.translate = function (x, y) {
      if (isField(this)) current.at.push([x, y]);
      return translate.call(this, x, y);
    };
  }, MAX_FRAME_STEP);
}

test.describe('Touch', () => {
  test.use({ hasTouch: true, viewport: { width: 412, height: 839 } });
  test.skip(({ browserName }) => browserName !== 'chromium', 'Only Chromium can send real touch gestures');

  for (const effect of ['snow', 'leaves'] as const) {
    test(`a scrolling finger pushes the ${effect}, and scrolling and taps still work`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await recordParticles(page);
      await page.addInitScript(([key, value]) => localStorage.setItem(key, value), [EFFECT_CHOICE_STORAGE_KEY, effect] as const);
      await page.goto('/uses', { waitUntil: 'networkidle' });
      await expectRunning(page, effect);

      const topSpeed = () => page.evaluate(() => (window as unknown as Recorder).topSpeed);
      // Falling, drifting and swaying together stay under this (px/s); a push reaches up to 250
      const unpushedLimit = 110;
      expect(await topSpeed()).toBeLessThan(unpushedLimit);

      const touch = await page.context().newCDPSession(page);
      const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: { x: number; y: number }[]) =>
        touch.send('Input.dispatchTouchEvent', { type, touchPoints });
      // The particles start in random places, so aim each swipe at the one nearest the middle of its path
      const nearestX = () =>
        page.evaluate(() => {
          const offPath = ([x, y]: number[]) => (x > 0 && x < innerWidth ? Math.abs(y - 550) : Number.POSITIVE_INFINITY);
          const [[x]] = (window as unknown as Recorder).particles.toSorted((a, b) => offPath(a) - offPath(b));
          return x;
        });
      for (let swipe = 0; swipe < 3; swipe++) {
        const x = await nearestX();
        await send('touchStart', [{ x, y: 700 }]);
        for (let y = 685; y >= 400; y -= 15) {
          await send('touchMove', [{ x, y }]);
          await page.evaluate(() => new Promise(requestAnimationFrame));
        }
        await send('touchEnd', []);
      }

      expect(await topSpeed()).toBeGreaterThan(unpushedLimit);
      expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(300);
      await page.locator('footer').getByRole('link', { name: 'About' }).tap();
      await expect(page).toHaveURL(/\/about$/);
    });
  }
});

test.describe('Halloween', () => {
  const html = (page: Page) => page.locator('html');
  const ORANGE = 'rgb(255, 140, 26)';

  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'no-preference' });
    await page.goto('/about', { waitUntil: 'networkidle' });
  });

  test('turns the accent orange on any day, and another choice turns it back', async ({ page }) => {
    const normal = await resolveColor(page, '--accentStroke');
    await choose(page, 'Halloween');
    await expect(trigger(page)).toHaveAccessibleName('Effects: Halloween');
    expect(await resolveColor(page, '--accentStroke')).toBe(ORANGE);
    await expect(field(page)).toHaveCount(0);

    await choose(page, 'Seasonal');
    await expect(html(page)).not.toHaveAttribute('data-accent');
    expect(await resolveColor(page, '--accentStroke')).toBe(normal);
  });

  test('is orange from the first paint of the next page load, before any app code runs', async ({ page }) => {
    await choose(page, 'Halloween');
    // Block the app's own JavaScript: only the inline first-paint script can set the accent now
    await page.route(/\/_app\/immutable\/.*\.js$/, (route) => route.abort());
    await page.reload();
    expect(await resolveColor(page, '--accentStroke')).toBe(ORANGE);
  });

  test('stays orange after hydration and a client-side navigation', async ({ page }) => {
    await choose(page, 'Halloween');
    await page.reload({ waitUntil: 'networkidle' });
    await expect(html(page)).toHaveAttribute('data-accent', 'halloween');
    await page.locator('footer').getByRole('link', { name: 'Uses' }).click();
    await expect(page).toHaveURL(/\/uses$/);
    await expect(html(page)).toHaveAttribute('data-accent', 'halloween');
  });

  test('goes back to the usual accent with reduced motion, which hides the menu to undo it', async ({ page }) => {
    await choose(page, 'Halloween');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(html(page)).not.toHaveAttribute('data-accent');
    await page.reload({ waitUntil: 'networkidle' });
    await expect(html(page)).not.toHaveAttribute('data-accent');
  });

  test('on October 31 the accent stays orange whatever the choice', async ({ page }) => {
    // The page as the server renders it on that day: its date is fixed when it's built
    await page.route('**/about', async (route) => {
      const response = await route.fetch();
      const page = (await response.text()).replace('halloween:false', 'halloween:true').replace('<html ', '<html data-accent="halloween" ');
      expect(page).toContain('halloween:true');
      await route.fulfill({ response, body: page });
    });
    await page.reload({ waitUntil: 'networkidle' });
    await choose(page, 'Off');
    await expect(field(page)).toHaveCount(0);
    expect(await resolveColor(page, '--accentStroke')).toBe(ORANGE);
  });

  test('its first-paint script is in the page exactly as hashed, and the policy allows that hash', async ({ request }) => {
    const response = await request.get('/about');
    expect(await response.text()).toContain(`<script>${HALLOWEEN_ACCENT_SCRIPT}</script>`);
    expect(response.headers()['content-security-policy-report-only']).toContain(`'${scriptHash(HALLOWEEN_ACCENT_SCRIPT)}'`);
  });
});

test('the server renders the effects menu button, so hydration never shifts the header', async ({ request }) => {
  expect(await (await request.get('/about')).text()).toContain('aria-label="Effects: Seasonal"');
});
