import { describe, expect, it } from 'vitest';
import { NEW_TAB_REL, newTabRel, opensInNewTab } from './new-tab.ts';

describe('opensInNewTab', () => {
  it('is true for _blank', () => {
    expect(opensInNewTab('_blank')).toBe(true);
  });

  it('is false for other targets or none', () => {
    expect(opensInNewTab('_self')).toBe(false);
    expect(opensInNewTab(undefined)).toBe(false);
  });
});

describe('newTabRel', () => {
  it('returns noopener noreferrer when no rel is given', () => {
    expect(newTabRel(undefined)).toBe('noopener noreferrer');
    expect(newTabRel('')).toBe('noopener noreferrer');
    expect(NEW_TAB_REL).toBe('noopener noreferrer');
  });

  it('appends only the missing tokens, keeping the given ones first', () => {
    expect(newTabRel('me')).toBe('me noopener noreferrer');
    expect(newTabRel('noreferrer')).toBe('noreferrer noopener');
  });

  it('does not duplicate tokens and normalizes whitespace', () => {
    expect(newTabRel('  noopener   noreferrer ')).toBe('noopener noreferrer');
  });
});
