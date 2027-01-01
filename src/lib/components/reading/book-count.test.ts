import { describe, expect, it } from 'vitest';
import { bookCountLabel } from './book-count.ts';

describe('bookCountLabel', () => {
  it.each([
    [0, '0 books'],
    [1, '1 book'],
    [2, '2 books'],
  ])('words %d as "%s"', (count, label) => {
    expect(bookCountLabel(count)).toBe(label);
  });
});
