import type { Page } from '@playwright/test';

/**
 * Empties the named lists in the page data that client-side navigation loads, at any depth. The e2e build always has
 * something in every list, so open the page through a link after calling this to see it without them.
 */
export async function emptyLists(page: Page, lists: string[]) {
  await page.route('**/__data.json*', async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    for (const { data = [] } of (body.nodes ?? []).filter(Boolean)) {
      // SvelteKit sends a flat array in which objects refer to their values by index
      const indexes = data.flatMap((value: unknown) =>
        value && typeof value === 'object' ? lists.map((list) => (value as Record<string, unknown>)[list]) : [],
      );
      for (const index of indexes) if (typeof index === 'number') data[index] = [];
    }
    await route.fulfill({ response, json: body });
  });
}
