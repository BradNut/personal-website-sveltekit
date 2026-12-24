import { describe, expect, it } from 'vitest';
import { formatWritingDate, writingPiecePath, writingTagPath } from './writing.ts';

describe('writing paths', () => {
  it('puts neither the kind nor the date in a piece URL', () => {
    expect(writingPiecePath('hello-world')).toBe('/writing/hello-world');
  });

  it('gives each Writing Tag its own URL', () => {
    expect(writingTagPath('self-hosting')).toBe('/writing/tags/self-hosting');
  });
});

describe('formatWritingDate', () => {
  it('shows the calendar day as written, whatever the time zone', () => {
    expect(formatWritingDate('2026-01-01')).toBe('January 1, 2026');
    expect(formatWritingDate('2026-12-31')).toBe('December 31, 2026');
  });
});
