import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { findColorViolations, readPaletteTokens } from './check-color-tokens.mjs';

const PALETTE = ['white', 'shellYellow', 'lightGrey'];
const svelte = (css) => `<script lang="ts">\n  let x = '#fff';\n</script>\n\n<p>Hi</p>\n\n<style>\n${css}\n</style>\n`;

describe('check-color-tokens CLI', () => {
  it("passes on this repository's components and styles", () => {
    const script = fileURLToPath(new URL('./check-color-tokens.mjs', import.meta.url));
    const result = spawnSync(process.execPath, [script], { encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
  });
});

describe('readPaletteTokens', () => {
  it('reads the token names declared in the Palette block only', () => {
    const css = ':root {\n\t/* Palette */\n\t--white: #ffffff;\n\t--shellYellow: #ffc850;\n\n\t/* Roles */\n\t--textColor: var(--white);\n}';
    assert.deepEqual(readPaletteTokens(css), ['white', 'shellYellow']);
  });

  it('throws when there is no Palette block', () => {
    assert.throws(() => readPaletteTokens(':root { --white: #fff; }'), /Palette/);
  });
});

describe('findColorViolations', () => {
  it('accepts role tokens, transparent and currentColor', () => {
    const css = '  p { color: var(--textColor); background: transparent; fill: currentColor; }';
    assert.deepEqual(findColorViolations('src/a.svelte', svelte(css), PALETTE), []);
  });

  it('rejects a palette token with its line number', () => {
    const findings = findColorViolations('src/a.svelte', svelte('  h1 { color: var(--white); }'), PALETTE);
    assert.deepEqual(findings, [{ file: 'src/a.svelte', line: 8, match: 'var(--white)', reason: 'palette token; use a role token' }]);
  });

  it('rejects a palette token used with a fallback', () => {
    const findings = findColorViolations('src/a.svelte', svelte('  a { color: var(--shellYellow, red); }'), PALETTE);
    assert.equal(findings.length, 1);
  });

  it('does not mistake a role token that starts with a palette name for a palette token', () => {
    const css = '  a { color: var(--whiteText); border-color: var(--lightGreyLine); }';
    assert.deepEqual(findColorViolations('src/a.svelte', svelte(css), PALETTE), []);
  });

  it('rejects hex and functional color literals', () => {
    const css = '  a { color: #ef4444; }\n  b { background: rgba(0, 0, 0, 0.1); }\n  c { color: oklch(70% 0.1 90); }';
    const findings = findColorViolations('src/a.svelte', svelte(css), PALETTE);
    assert.deepEqual(
      findings.map(({ line, match }) => [line, match]),
      [
        [8, '#ef4444'],
        [9, 'rgba('],
        [10, 'oklch('],
      ],
    );
  });

  it('ignores colors outside <style> blocks and inside comments', () => {
    const css = '  /* was #ffc850 (var(--shellYellow)) */\n  a { color: var(--accentStroke); }';
    assert.deepEqual(findColorViolations('src/a.svelte', svelte(css), PALETTE), []);
  });

  it('checks every line of a .pcss file', () => {
    const findings = findColorViolations('src/styles/typeography.pcss', 'h1 {\n\tcolor: var(--white);\n}', PALETTE);
    assert.deepEqual(
      findings.map(({ line }) => line),
      [2],
    );
  });

  it('skips the global stylesheet and exempt files', () => {
    const css = 'a { color: var(--white); background: #131415; }';
    assert.deepEqual(findColorViolations('src/styles/global.pcss', css, PALETTE), []);
    assert.deepEqual(findColorViolations('src/lib/components/social-image-card.svelte', svelte(css), PALETTE), []);
  });
});
