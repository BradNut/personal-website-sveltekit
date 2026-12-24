import { describe, expect, it } from 'vitest';
import { EFFECT_OPTIONS, isEffectChoice, rememberedEffectChoice } from './seasonal-effects.ts';

describe('EFFECT_OPTIONS', () => {
  it('lists Seasonal, every effect, then Off', () => {
    expect(EFFECT_OPTIONS.map(({ label }) => label)).toEqual(['Seasonal', 'Snow', 'Autumn leaves', 'Off']);
  });
});

describe('isEffectChoice', () => {
  it.each(['seasonal', 'snow', 'leaves', 'off'])('accepts %s', (value) => {
    expect(isEffectChoice(value)).toBe(true);
  });

  it.each([null, undefined, '', 'on', 'Snow', 'toString', 0, 1])('rejects %s', (value) => {
    expect(isEffectChoice(value)).toBe(false);
  });
});

describe('rememberedEffectChoice', () => {
  const storage = (items: Record<string, string>) => ({ getItem: (key: string) => items[key] ?? null });

  it('is the stored Effect Choice', () => {
    expect(rememberedEffectChoice(storage({ 'seasonal-effect-choice': 'leaves' }))).toBe('leaves');
  });

  it('is Seasonal when nothing or something unknown is stored', () => {
    expect(rememberedEffectChoice(storage({}))).toBe('seasonal');
    expect(rememberedEffectChoice(storage({ 'seasonal-effect-choice': 'sideways' }))).toBe('seasonal');
  });

  it('carries snow turned off with the old toggle over as Off, but not snow left on', () => {
    expect(rememberedEffectChoice(storage({ 'snow-choice': 'off' }))).toBe('off');
    expect(rememberedEffectChoice(storage({ 'snow-choice': 'on' }))).toBe('seasonal');
  });

  it('prefers a newer Effect Choice to the old snow toggle', () => {
    expect(rememberedEffectChoice(storage({ 'seasonal-effect-choice': 'seasonal', 'snow-choice': 'off' }))).toBe('seasonal');
  });
});
