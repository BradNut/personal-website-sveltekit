import { describe, expect, it } from 'vitest';
import { COLOR_SCHEME_CHOICES, isColorSchemeChoice } from './color-scheme.ts';

describe('isColorSchemeChoice', () => {
  it('accepts every Color Scheme Choice', () => {
    for (const choice of Object.values(COLOR_SCHEME_CHOICES)) expect(isColorSchemeChoice(choice)).toBe(true);
  });

  it.each([null, undefined, '', 'Light', 'auto', 'mode-watcher-mode', 1])('rejects %s', (value) => {
    expect(isColorSchemeChoice(value)).toBe(false);
  });
});
