import { describe, expect, it, vi } from 'vitest';
import { COLOR_SCHEME_SCRIPT, COLOR_SCHEME_SCRIPT_PLACEHOLDER } from '#lib/shared/color-scheme-script.ts';
import { handleColorSchemeScript } from './color-scheme-script-handle';

type HandleInput = Parameters<typeof handleColorSchemeScript>[0];
type ResolveOptions = NonNullable<Parameters<HandleInput['resolve']>[1]>;

/** Runs a page chunk through the handle's transformPageChunk. */
async function transform(html: string) {
  let options: ResolveOptions | undefined;
  const resolve = vi.fn(async (_event: unknown, resolveOptions?: ResolveOptions) => {
    options = resolveOptions;
    return new Response('');
  }) as unknown as HandleInput['resolve'];
  await handleColorSchemeScript({ event: {} as HandleInput['event'], resolve });
  return options?.transformPageChunk?.({ html, done: true });
}

describe('handleColorSchemeScript', () => {
  it('replaces the placeholder with the exact script text the CSP hash covers', async () => {
    const html = await transform(`<body>${COLOR_SCHEME_SCRIPT_PLACEHOLDER}<div></div></body>`);

    expect(html).toBe(`<body><script>${COLOR_SCHEME_SCRIPT}</script><div></div></body>`);
  });

  it('leaves chunks without the placeholder unchanged', async () => {
    expect(await transform('<p>$& and $1 stay literal</p>')).toBe('<p>$& and $1 stay literal</p>');
  });
});
