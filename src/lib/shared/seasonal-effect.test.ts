import { describe, expect, it } from 'vitest';
import { SEASONAL_EFFECTS } from '#lib/constants/seasonal-effects.ts';
import { activeSeasonalEffect, effectToShow, isHalloween, seasonDate } from './seasonal-effect.ts';

// Local-time constructors: the date rules read the month and day in the runtime's time zone.
const day = (year: number, month: number, date: number, hours = 12) => new Date(year, month - 1, date, hours);

describe('activeSeasonalEffect', () => {
  it.each([
    ['the first moment of November', day(2026, 11, 1, 0), 'snow'],
    ['December', day(2026, 12, 25), 'snow'],
    ['New Year', day(2027, 1, 1, 0), 'snow'],
    ['the last day of a leap February', day(2028, 2, 29, 23), 'snow'],
    ['the last day of a common February', day(2027, 2, 28, 23), 'snow'],
    ['the first moment of March', day(2027, 3, 1, 0), null],
    ['July', day(2026, 7, 4), null],
    ['the last moment of July 31', new Date(2026, 6, 31, 23, 59, 59, 999), null],
    ['the first moment of August 1', day(2026, 8, 1, 0), 'leaves'],
    ['the last moment of September 30', new Date(2026, 8, 30, 23, 59, 59, 999), 'leaves'],
    ['the first moment of October 1', day(2026, 10, 1, 0), 'pumpkins'],
    ['the last moment of October 31', new Date(2026, 9, 31, 23, 59, 59, 999), 'pumpkins'],
  ])('on %s', (_, date, effect) => {
    expect(activeSeasonalEffect(date)).toBe(effect);
  });

  it('is nothing for an invalid date', () => {
    expect(activeSeasonalEffect(new Date(Number.NaN))).toBeNull();
  });
});

describe('the seasons', () => {
  it('never overlap', () => {
    const months = Object.values(SEASONAL_EFFECTS).flatMap((effect) => [...effect.months]);
    expect(new Set(months).size).toBe(months.length);
  });
});

describe('effectToShow', () => {
  it('shows whatever is in season for Seasonal, or nothing between seasons', () => {
    expect(effectToShow('seasonal', 'leaves')).toBe('leaves');
    expect(effectToShow('seasonal', 'pumpkins')).toBe('pumpkins');
    expect(effectToShow('seasonal', 'snow')).toBe('snow');
    expect(effectToShow('seasonal', null)).toBeNull();
  });

  it('shows a picked effect whatever is in season', () => {
    expect(effectToShow('snow', null)).toBe('snow');
    expect(effectToShow('leaves', 'snow')).toBe('leaves');
  });

  it('shows the pumpkins for Halloween whatever is in season', () => {
    expect(effectToShow('halloween', null)).toBe('pumpkins');
    expect(effectToShow('halloween', 'leaves')).toBe('pumpkins');
    expect(effectToShow('halloween', 'pumpkins')).toBe('pumpkins');
  });

  it('shows nothing for Off', () => {
    expect(effectToShow('off', 'snow')).toBeNull();
    expect(effectToShow('off', 'pumpkins')).toBeNull();
    expect(effectToShow('off', null)).toBeNull();
  });
});

describe('isHalloween', () => {
  it.each([
    ['the first moment of October 31', day(2026, 10, 31, 0), true],
    ['the last moment of October 31', new Date(2027, 9, 31, 23, 59, 59, 999), true],
    ['October 30', new Date(2026, 9, 30, 23, 59, 59, 999), false],
    ['November 1', day(2026, 11, 1, 0), false],
    ['the 31st of another month', day(2026, 12, 31), false],
    ['an invalid date', new Date(Number.NaN), false],
  ])('on %s', (_, date, expected) => {
    expect(isHalloween(date)).toBe(expected);
  });
});

describe('seasonDate', () => {
  const now = day(2026, 6, 18);

  it('is now when nothing is pinned', () => {
    expect(seasonDate(undefined, now)).toBe(now);
    expect(seasonDate('', now)).toBe(now);
  });

  it.each([
    ['2026-12-15', 'snow'],
    ['2026-07-31', null],
    ['2026-08-01', 'leaves'],
    ['2026-09-30', 'leaves'],
    ['2026-10-01', 'pumpkins'],
    ['2026-10-31', 'pumpkins'],
    ['2026-11-01', 'snow'],
    ['2027-02-28', 'snow'],
    ['2027-03-01', null],
  ])('reads a pinned %s by its own month, whatever now is', (pinned, effect) => {
    expect(activeSeasonalEffect(seasonDate(pinned, now))).toBe(effect);
    expect(activeSeasonalEffect(seasonDate(pinned, day(2026, 12, 18)))).toBe(effect);
  });

  it('pins noon of that day', () => {
    const pinned = seasonDate('2026-11-01', now);
    expect([pinned.getFullYear(), pinned.getMonth(), pinned.getDate(), pinned.getHours()]).toEqual([2026, 10, 1, 12]);
  });
});
