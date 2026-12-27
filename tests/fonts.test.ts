import { expect, type Page, test } from '@playwright/test';
import { WRITING_FIXTURES } from './helpers/writing-fixtures.ts';

/** The site's own font families, and the file each needs for English text. */
const LATIN_FILES = ['FiraCode-SemiBold-latin.woff2', 'FiraSans-Regular-latin.woff2'];

/** The file names of the fonts `page` downloads from now on. */
function recordFontDownloads(page: Page): Set<string> {
  const fonts = new Set<string>();
  page.on('requestfinished', (request) => {
    if (request.resourceType() === 'font') fonts.add(new URL(request.url()).pathname.split('/').at(-1) ?? '');
  });
  return fonts;
}

/** The font families with a loaded face, once `page` has no fonts left to load. */
async function loadedFamilies(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].filter(({ status }) => status === 'loaded').map(({ family }) => family.replaceAll('"', ''));
  });
}

test.describe('Fonts', () => {
  test('text uses Fira Sans and headings Fira Code, and English text downloads only their Latin files', async ({ page }) => {
    const fonts = recordFontDownloads(page);
    await page.goto('/about', { waitUntil: 'networkidle' });
    expect(await loadedFamilies(page)).toEqual(expect.arrayContaining(['Fira Code', 'Fira Sans']));
    expect([...fonts].sort()).toEqual(LATIN_FILES);
  });

  test('code uses the Regular weight of Fira Code, which only pages with code download', async ({ page }) => {
    const fonts = recordFontDownloads(page);
    await page.goto(WRITING_FIXTURES.plainPost.path, { waitUntil: 'networkidle' });
    expect([...fonts].sort()).toEqual(LATIN_FILES);
    await page.goto(WRITING_FIXTURES.postWithEverything.path, { waitUntil: 'networkidle' });
    expect([...fonts]).toContain('FiraCode-Regular-latin.woff2');
    await expect(page.locator('.prose pre').first()).toHaveCSS('font-weight', '400');
  });

  for (const { family, weight } of [
    { family: 'Fira Sans', weight: 400 },
    { family: 'Fira Code', weight: 400 },
    { family: 'Fira Code', weight: 600 },
  ]) {
    test(`${family} ${weight} has the accented letters, punctuation and symbols titles and names use`, async ({ page }) => {
      await page.goto('/about');
      const missing = await page.evaluate(
        async ({ family, weight }) => {
          const characters = [...'ABCxyz0189&@#%éèüñçøåßæŒœÁÖłŁőžŠčğşıńśżřěūț’‘“”–—…•€™©®°×→←'];
          const context = document.createElement('canvas').getContext('2d');
          if (!context) throw new Error('No canvas');
          await document.fonts.load(`${weight} 100px "${family}"`, characters.join(''));
          const width = (character: string, fallback: string) => {
            context.font = `${weight} 100px "${family}", ${fallback}`;
            return context.measureText(character).width;
          };
          // A character the font lacks comes from the fallback, so its width depends on which fallback that is
          return characters.filter((character) => width(character, 'serif') !== width(character, 'monospace'));
        },
        { family, weight },
      );
      expect(missing).toEqual([]);
    });
  }
});
