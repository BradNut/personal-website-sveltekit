import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { CurrentlyReadingBook } from '#lib/types/reading.ts';
import CurrentlyReading from './currently-reading.svelte';

const book = (overrides: Partial<CurrentlyReadingBook> = {}): CurrentlyReadingBook => ({
  id: '1',
  title: 'Golden Son',
  authors: ['Pierce Brown'],
  series: [{ name: 'Red Rising', number: 2 }],
  cover: '/api/books/covers/golden-son.jpg',
  url: 'https://openlibrary.org/isbn/9780345539816',
  percentRead: 42,
  ...overrides,
});

const bodyFor = (...books: CurrentlyReadingBook[]) => render(CurrentlyReading, { props: { books } }).body;

describe('CurrentlyReading', () => {
  it('renders nothing, not even a heading, when no book is in progress', () => {
    expect(bodyFor()).not.toMatch(/<h2|<section/);
  });

  it('names a Series with its number, also 0, and without one', () => {
    const series = [
      { name: 'Red Rising', number: 2 },
      { name: 'Prequels', number: 0 },
      { name: 'Unnumbered', number: null },
    ];
    expect(bodyFor(book({ series }))).toContain('Red Rising #2, Prequels #0, Unnumbered</p>');
  });

  it('leaves out what a book does not have', () => {
    const body = bodyFor(book({ authors: [], series: [], cover: null, url: null, percentRead: null }));
    expect(body).toContain('Golden Son');
    expect(body).not.toMatch(/<a\b|<img|<p\b|<progress/);
  });
});
