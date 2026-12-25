import { describe, expect, it } from 'vitest';
import { EFFECT_OPTIONS, rememberedEffectChoice } from './seasonal-effects.ts';

describe('EFFECT_OPTIONS', () => {
  it('lists Seasonal, every effect with the pumpkins as Halloween, then Off', () => {
    expect(EFFECT_OPTIONS.map(({ label }) => label)).toEqual(['Seasonal', 'Snow', 'Autumn leaves', 'Halloween', 'Off']);
    expect(EFFECT_OPTIONS.map(({ value }) => value)).toEqual(['seasonal', 'snow', 'leaves', 'halloween', 'off']);
  });
});

describe('rememberedEffectChoice', () => {
  const storage = (items: Record<string, string>) => ({ getItem: (key: string) => items[key] ?? null });

  it.each(['seasonal', 'snow', 'leaves', 'halloween', 'off'])('is the stored Effect Choice %s', (choice) => {
    expect(rememberedEffectChoice(storage({ 'seasonal-effect-choice': choice }))).toBe(choice);
  });

  it('is Seasonal when nothing is stored', () => {
    expect(rememberedEffectChoice(storage({}))).toBe('seasonal');
  });

  it.each(['', 'on', 'Snow', 'pumpkins', 'toString', 'sideways'])('is Seasonal when the unknown value "%s" is stored', (value) => {
    expect(rememberedEffectChoice(storage({ 'seasonal-effect-choice': value }))).toBe('seasonal');
  });

  it('carries snow turned off with the old toggle over as Off, but not snow left on', () => {
    expect(rememberedEffectChoice(storage({ 'snow-choice': 'off' }))).toBe('off');
    expect(rememberedEffectChoice(storage({ 'snow-choice': 'on' }))).toBe('seasonal');
  });

  it('prefers a newer Effect Choice to the old snow toggle', () => {
    expect(rememberedEffectChoice(storage({ 'seasonal-effect-choice': 'seasonal', 'snow-choice': 'off' }))).toBe('seasonal');
  });
});
