/** "1 book" or "2 books". */
export function bookCountLabel(count: number): string {
  return `${count} ${count === 1 ? 'book' : 'books'}`;
}
