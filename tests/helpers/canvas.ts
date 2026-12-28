import type { Locator } from '@playwright/test';
import { resolveColor } from './computed-style.ts';

/** Whether a canvas shows, more than half opaque, the color a role token has on the page right now. */
export async function showsColor(canvas: Locator, token: string): Promise<boolean> {
  const color = await resolveColor(canvas.page(), token);
  return canvas.evaluate((element: HTMLCanvasElement, rgb) => {
    const wanted = rgb.match(/\d+/g)?.map(Number) ?? [];
    const { data } = element.getContext('2d')?.getImageData(0, 0, element.width, element.height) ?? { data: [] };
    for (let i = 0; i < data.length; i += 4) {
      // See-through pixels round their color by a few steps
      if (data[i + 3] > 128 && wanted.every((value, channel) => Math.abs(data[i + channel] - value) <= 3)) return true;
    }
    return false;
  }, color);
}
