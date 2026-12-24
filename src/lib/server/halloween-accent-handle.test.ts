import { afterEach, describe, expect, it, vi } from 'vitest';
import { HALLOWEEN_ACCENT_SCRIPT } from '#lib/shared/halloween-accent-script.ts';
import { handleHalloweenAccent } from './halloween-accent-handle.ts';

type HandleInput = Parameters<typeof handleHalloweenAccent>[0];
type ResolveOptions = NonNullable<Parameters<HandleInput['resolve']>[1]>;

/** The page chunk as the handle sends it on this day (local time). */
async function pageOn(date: Date, html: string) {
  vi.useFakeTimers({ now: date, toFake: ['Date'] });
  let options: ResolveOptions | undefined;
  const resolve = (async (_event: unknown, resolveOptions?: ResolveOptions) => {
    options = resolveOptions;
    return new Response('');
  }) as unknown as HandleInput['resolve'];
  await handleHalloweenAccent({ event: {} as HandleInput['event'], resolve });
  return (await options?.transformPageChunk?.({ html, done: true })) ?? html;
}

const PAGE = '<!DOCTYPE html>\n<html lang="en">\n<head></head></html>';
const SCRIPT = `<script>${HALLOWEEN_ACCENT_SCRIPT}</script>`;

// SEASON_DATE is unset here; seasonDate's own tests cover a pinned date.
describe('handleHalloweenAccent', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('marks <html> on October 31', async () => {
    expect(await pageOn(new Date(2026, 9, 31, 12), PAGE)).toBe(
      `<!DOCTYPE html>\n<html data-accent="halloween" lang="en">\n<head>${SCRIPT}</head></html>`,
    );
  });

  it('only adds the first-paint script on the days around it', async () => {
    expect(await pageOn(new Date(2026, 9, 30, 12), PAGE)).toBe(`<!DOCTYPE html>\n<html lang="en">\n<head>${SCRIPT}</head></html>`);
    expect(await pageOn(new Date(2026, 10, 1, 12), PAGE)).toBe(`<!DOCTYPE html>\n<html lang="en">\n<head>${SCRIPT}</head></html>`);
  });

  it('leaves chunks without <html> or </head> alone', async () => {
    expect(await pageOn(new Date(2026, 9, 31, 12), '<p>$& stays</p>')).toBe('<p>$& stays</p>');
  });
});
