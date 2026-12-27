import { expect, type Page, test } from '@playwright/test';

/** The site's own font families, and the file each needs for English text. */
const LATIN_FILES = ['FiraCode-SemiBold-latin.woff2', 'FiraSans-Regular-latin.woff2'];

/** The file names of the fonts `page` downloads from now on. */
function downloadedFonts(page: Page): Set<string> {
  const fonts = new Set<string>();
  page.on('requestfinished', (request) => {
    if (request.resourceType() === 'font') fonts.add(new URL(request.url()).pathname.split('/').at(-1) ?? '');
  });
  return fonts;
}

/** The families with a loaded face, and those with a broken one. */
async function fontFamilies(page: Page): Promise<{ loaded: string[]; broken: string[] }> {
  return page.evaluate(async () => {
    await document.fonts.ready;
    const withStatus = (status: FontFaceLoadStatus) => [
      ...new Set([...document.fonts].filter((face) => face.status === status).map(({ family }) => family.replaceAll('"', ''))),
    ];
    return { loaded: withStatus('loaded').sort(), broken: withStatus('error') };
  });
}

test.describe('Fonts', () => {
  test('text uses Fira Sans and headings Fira Code, and English text downloads only their Latin files', async ({ page }) => {
    const fonts = downloadedFonts(page);
    await page.goto('/about', { waitUntil: 'networkidle' });
    const { loaded, broken } = await fontFamilies(page);
    expect(loaded).toEqual(expect.arrayContaining(['Fira Code', 'Fira Sans']));
    expect(broken).toEqual([]);
    expect([...fonts].sort()).toEqual(LATIN_FILES);
  });

  for (const { family, weight } of [
    { family: 'Fira Sans', weight: 400 },
    { family: 'Fira Code', weight: 600 },
  ]) {
    test(`${family} has the accented letters, punctuation and symbols titles and names use`, async ({ page }) => {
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
