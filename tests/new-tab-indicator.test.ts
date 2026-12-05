import { expect, test } from '@playwright/test';

test.describe('New-tab indicator', () => {
  test('anchors its hidden announcement to the indicator, not the page', async ({ page }) => {
    // The tech stack's labels carry the announcement as hidden text
    await page.goto('/about');
    const announcements = page.locator('.new-tab-indicator .visually-hidden');
    expect(await announcements.count()).toBeGreaterThan(0);

    // An unpositioned indicator lets the absolute announcement escape scroll boxes and extend the page
    const escaped = await announcements.evaluateAll(
      (spans) => spans.filter((span) => !(span as HTMLElement).offsetParent?.classList.contains('new-tab-indicator')).length,
    );
    expect(escaped).toBe(0);
  });
});
