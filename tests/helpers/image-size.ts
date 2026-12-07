import { expect, type Locator } from '@playwright/test';

/** Screens to check responsive images on: a mid-range phone (Lighthouse's mobile profile) and 1x and 2x desktops. */
export const IMAGE_SIZE_VIEWPORTS = [
  { name: 'phone', viewport: { width: 412, height: 823 }, deviceScaleFactor: 1.75 },
  { name: 'desktop', viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  { name: 'high-density desktop', viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 },
] as const;

/** The real pixel width of a downloaded image file, and the width its box needs in device pixels. */
export interface ImageMeasurement {
  fileWidth: number;
  neededWidth: number;
}

/** Waits until `image` is visible and its chosen file has loaded. */
export async function waitForImageLoad(image: Locator): Promise<void> {
  await expect(image).toBeVisible();
  await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
}

/**
 * The real pixel width of the file the browser chose for `image`, and the width its box needs on this screen.
 * With a srcset, `naturalWidth` is scaled by the chosen candidate's density, so the chosen file is loaded on its own.
 */
export async function measureDownloadedImage(image: Locator): Promise<ImageMeasurement> {
  await waitForImageLoad(image);
  return image.evaluate(async (img: HTMLImageElement) => {
    const file = new Image();
    file.src = img.currentSrc;
    await file.decode();
    return { fileWidth: file.naturalWidth, neededWidth: img.getBoundingClientRect().width * window.devicePixelRatio };
  });
}

/** Sharp: at least one image pixel per device pixel. Lean: no more than twice what the screen can show. */
export function expectSizedForScreen({ fileWidth, neededWidth }: ImageMeasurement) {
  expect(fileWidth, 'file narrower than the screen needs').toBeGreaterThanOrEqual(Math.floor(neededWidth));
  expect(fileWidth, 'file over twice as wide as the screen needs').toBeLessThanOrEqual(neededWidth * 2);
}
