import { describe, expect, it } from 'vitest';
import { isSnowSeason } from './snow-season.ts';

// Local-time constructors: isSnowSeason reads the month in the runtime's time zone.
const day = (year: number, month: number, date: number, hours = 12) => new Date(year, month - 1, date, hours);

describe('isSnowSeason', () => {
  it.each([
    ['the first moment of November', day(2026, 11, 1, 0)],
    ['December', day(2026, 12, 25)],
    ['New Year', day(2027, 1, 1, 0)],
    ['the last day of a leap February', day(2028, 2, 29, 23)],
    ['the last day of a common February', day(2027, 2, 28, 23)],
  ])('is in season on %s', (_, date) => {
    expect(isSnowSeason(date)).toBe(true);
  });

  it.each([
    ['the last moment of October', new Date(2026, 9, 31, 23, 59, 59, 999)],
    ['the first moment of March', day(2027, 3, 1, 0)],
    ['July', day(2026, 7, 4)],
    ['September', day(2026, 9, 30)],
  ])('is out of season on %s', (_, date) => {
    expect(isSnowSeason(date)).toBe(false);
  });

  it('is out of season for an invalid date', () => {
    expect(isSnowSeason(new Date(Number.NaN))).toBe(false);
  });
});
