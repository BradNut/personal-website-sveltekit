import { expect, test } from '@playwright/test';

test.describe('robots.txt', () => {
  test('declares the sitemap and has no Host directive', async ({ request }) => {
    const response = await request.get('/robots.txt');
    expect(response.status()).toBe(200);

    const lines = (await response.text()).split('\n').map((line) => line.trim());
    expect(lines).toContain('Sitemap: https://bradleyshellnut.com/sitemap.xml');
    expect(lines.filter((line) => /^host\s*:/i.test(line))).toEqual([]);
  });
});
