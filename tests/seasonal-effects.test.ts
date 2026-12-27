import { expect, type Page, test } from '@playwright/test';
import { scriptHash } from '../src/lib/constants/csp-directives.ts';
import { EFFECT_CHOICE_STORAGE_KEY } from '../src/lib/constants/seasonal-effects.ts';
import { HALLOWEEN_ACCENT_SCRIPT } from '../src/lib/shared/halloween-accent-script.ts';
import { expectWcagAA } from './helpers/axe.ts';
import { showsColor } from './helpers/canvas.ts';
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

/**
 * Serves /about as the server renders it on another day: with `effect` in season, or none, and on October 31 with the
 * Halloween Accent. The server's own date is fixed when it's built.
 */
async function serveOnDay(page: Page, { effect, halloween = false }: { effect: string | null; halloween?: boolean }) {
  await page.route('**/about', async (route) => {
    const response = await route.fetch();
    let html = await response.text();
    const inSeason = `seasonalEffect:${JSON.stringify(effect)}`;
    html = html.replace(/seasonalEffect:"\w+"/, inSeason);
    html = effect
      ? html.replace(`data-effect="${IN_SEASON}"`, `data-effect="${effect}"`)
      : html.replace(/<canvas class="particle-field.*?<\/canvas>/, '');
    if (halloween) html = html.replace('halloween:false', 'halloween:true').replace('<html ', '<html data-accent="halloween" ');
    expect(html).toContain(inSeason);
    expect(html).toContain(`halloween:${halloween}`);
    await route.fulfill({ response, body: html });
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

  test('the particles change color with the Color Scheme', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await choose(page, 'Autumn leaves');
    await expect.poll(() => showsColor(field(page), '--leafRed')).toBe(true);
    await page.emulateMedia({ colorScheme: 'light' });
    await expect.poll(() => showsColor(field(page), '--leafRed')).toBe(true);
    await expect.poll(() => showsColor(field(page), '--leafGold')).toBe(true);
  });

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
    await serveOnDay(page, { effect: null });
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

/** Records the fastest any particle moves (px/s) in `window.topSpeed`, from what the canvas draws each frame. */
async function recordTopSpeed(page: Page) {
  await page.addInitScript(() => {
    const recorder = window as unknown as { topSpeed: number };
    recorder.topSpeed = 0;
    let previous: { time: number; at: number[][] } | undefined;
    let current = { time: 0, at: [] as number[][] };
    const context = CanvasRenderingContext2D.prototype;
    const { clearRect, arc, translate } = context;
    const isField = ({ canvas }: CanvasRenderingContext2D) => canvas.classList.contains('particle-field');

    // Every frame starts by clearing the field
    context.clearRect = function (...args) {
      if (isField(this)) {
        // Particles move at most 50 ms' worth per frame, however long it took (MAX_FRAME_STEP in particle-physics.ts)
        const seconds = Math.min((current.time - (previous?.time ?? 0)) / 1000, 0.05);
        for (const [index, [x, y]] of current.at.entries()) {
          const [lastX, lastY] = previous?.at[index] ?? [x, y];
          const distance = Math.hypot(x - lastX, y - lastY);
          // A longer jump is a particle starting over at another edge
          if (seconds > 0.008 && distance < 40) recorder.topSpeed = Math.max(recorder.topSpeed, distance / seconds);
        }
        previous = current;
        // The frame's own time, which the particles move by: a frame drawn late would otherwise look faster or slower
        current = { time: Number(document.timeline.currentTime), at: [] };
      }
      return clearRect.apply(this, args);
    };
    // Snow is drawn with arc(), every other shape with translate()
    context.arc = function (...args) {
      if (isField(this)) current.at.push([args[0], args[1]]);
      return arc.apply(this, args);
    };
    context.translate = function (x, y) {
      if (isField(this)) current.at.push([x, y]);
      return translate.call(this, x, y);
    };
  });
}

/** Makes the page's random numbers the same on every run, so the particles always start in the same places. */
async function seedRandom(page: Page) {
  await page.addInitScript(() => {
    let state = 1;
    // A Lehmer generator
    Math.random = () => {
      state = (state * 48_271) % 2_147_483_647;
      return state / 2_147_483_647;
    };
  });
}

test.describe('Touch', () => {
  test.use({ hasTouch: true, viewport: { width: 412, height: 839 } });
  test.skip(({ browserName }) => browserName !== 'chromium', 'Only Chromium can send real touch gestures');

  for (const [choice, effect] of [
    ['snow', 'snow'],
    ['leaves', 'leaves'],
    ['halloween', 'pumpkins'],
  ] as const) {
    test(`a scrolling finger pushes the ${effect}, and scrolling and taps still work`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await seedRandom(page);
      await recordTopSpeed(page);
      await page.addInitScript(([key, value]) => localStorage.setItem(key, value), [EFFECT_CHOICE_STORAGE_KEY, choice] as const);
      await page.goto('/uses', { waitUntil: 'networkidle' });
      await expectRunning(page, effect);

      const topSpeed = () => page.evaluate(() => (window as unknown as { topSpeed: number }).topSpeed);
      // Falling, drifting and swaying together stay under 110 px/s; a push reaches up to 250
      expect(await topSpeed()).toBeLessThan(110);

      // From further down the page, so a finger moving down scrolls it back up
      await page.evaluate(() => window.scrollTo({ top: 2000, behavior: 'instant' }));
      const scrolledFrom = await page.evaluate(() => window.scrollY);
      expect(scrolledFrom).toBeGreaterThan(300);

      const touch = await page.context().newCDPSession(page);
      const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: { x: number; y: number }[]) =>
        touch.send('Input.dispatchTouchEvent', { type, touchPoints });
      // Swipes across the screen's width, close enough together that no particle between two of them gets only a weak
      // push, and downward, so the push adds to the fall instead of working against it
      for (const x of [50, 110, 170, 230, 290, 350]) {
        await send('touchStart', [{ x, y: 400 }]);
        for (let y = 415; y <= 700; y += 15) {
          await send('touchMove', [{ x, y }]);
          await page.evaluate(() => new Promise(requestAnimationFrame));
        }
        await send('touchEnd', []);
      }

      expect(await topSpeed()).toBeGreaterThan(150);
      expect(await page.evaluate(() => window.scrollY)).toBeLessThan(scrolledFrom - 300);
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

  test('drops pumpkins and turns the accent orange on any day, and another choice undoes both', async ({ page }) => {
    const normal = await resolveColor(page, '--accentStroke');
    await choose(page, 'Halloween');
    await expect(trigger(page)).toHaveAccessibleName('Effects: Halloween');
    expect(await resolveColor(page, '--accentStroke')).toBe(ORANGE);
    await expectRunning(page, 'pumpkins');
    await expect.poll(() => hasDrawing(page)).toBe(true);

    await choose(page, 'Seasonal');
    await expectRunning(page, IN_SEASON);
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

  test('is remembered: the pumpkins and accent survive a reload and a client-side navigation', async ({ page }) => {
    await choose(page, 'Halloween');
    expect(await storedChoice(page)).toBe('halloween');
    await page.reload({ waitUntil: 'networkidle' });
    await expect(trigger(page)).toHaveAccessibleName('Effects: Halloween');
    await expect(html(page)).toHaveAttribute('data-accent', 'halloween');
    await expectRunning(page, 'pumpkins');
    await page.locator('footer').getByRole('link', { name: 'Uses' }).click();
    await expect(page).toHaveURL(/\/uses$/);
    await expect(html(page)).toHaveAttribute('data-accent', 'halloween');
    await expectRunning(page, 'pumpkins');
  });

  test('does not count with reduced motion, which hides the menu to undo it', async ({ page }) => {
    await choose(page, 'Halloween');
    await expectRunning(page, 'pumpkins');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(html(page)).not.toHaveAttribute('data-accent');
    await expect(field(page)).toHaveCount(0);
    await page.reload({ waitUntil: 'networkidle' });
    await expect(html(page)).not.toHaveAttribute('data-accent');
    await expect(field(page)).toHaveCount(0);
  });

  test('in October Seasonal drops pumpkins with the usual accent, and Off stops them', async ({ page }) => {
    await serveOnDay(page, { effect: 'pumpkins' });
    await page.reload({ waitUntil: 'networkidle' });
    await expect(trigger(page)).toHaveAccessibleName('Effects: Seasonal');
    await expectRunning(page, 'pumpkins');
    await expect(html(page)).not.toHaveAttribute('data-accent');

    await choose(page, 'Off');
    await expect(field(page)).toHaveCount(0);
  });

  test('on October 31 the accent stays orange whatever the choice', async ({ page }) => {
    await serveOnDay(page, { effect: 'pumpkins', halloween: true });
    await page.reload({ waitUntil: 'networkidle' });
    await expectRunning(page, 'pumpkins');
    expect(await resolveColor(page, '--accentStroke')).toBe(ORANGE);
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
