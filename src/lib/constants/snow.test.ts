import { describe, expect, it } from 'vitest';
import { isSnowChoice, SNOW_CHOICES } from './snow.ts';

describe('isSnowChoice', () => {
  it('accepts every Snow Choice', () => {
    for (const choice of Object.values(SNOW_CHOICES)) expect(isSnowChoice(choice)).toBe(true);
  });

  it.each([null, undefined, '', 'On', 'true', 0, 1])('rejects %s', (value) => {
    expect(isSnowChoice(value)).toBe(false);
  });
});
