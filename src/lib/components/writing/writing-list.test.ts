import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { WritingPiece } from '#lib/types/writing.ts';
import LatestWriting from './latest-writing.svelte';
import WritingList from './writing-list.svelte';

const piece = (overrides: Partial<WritingPiece>): WritingPiece => ({
  slug: 'a',
  kind: 'post',
  title: 'A',
  date: '2026-01-01',
  description: 'About A.',
  tags: [],
  draft: false,
  ...overrides,
});
const note = piece({ slug: 'n', kind: 'note', title: 'N' });

describe('WritingList', () => {
  it('shows Posts before Notes', () => {
    const { body } = render(WritingList, { props: { posts: [piece({})], notes: [note] } });
    expect(body.indexOf('>Posts<')).toBeGreaterThan(-1);
    expect(body.indexOf('>Posts<')).toBeLessThan(body.indexOf('>Notes<'));
  });

  it('hides the heading of an empty group', () => {
    expect(render(WritingList, { props: { posts: [], notes: [note] } }).body).not.toContain('Posts');
    expect(render(WritingList, { props: { posts: [piece({})], notes: [] } }).body).not.toContain('Notes');
  });

  it('marks drafts, and only drafts, of both kinds', () => {
    const badges = (draft: boolean) => {
      const { body } = render(WritingList, { props: { posts: [piece({ draft })], notes: [{ ...note, draft }] } });
      return body.match(/Draft/g)?.length ?? 0;
    };
    expect(badges(true)).toBe(2);
    expect(badges(false)).toBe(0);
  });
});

describe('LatestWriting', () => {
  it('is hidden until something is published', () => {
    expect(render(LatestWriting, { props: { pieces: [] } }).body).not.toContain('Latest writing');
  });

  it('says which kind each piece is and links to all writing', () => {
    const { body } = render(LatestWriting, { props: { pieces: [piece({}), note] } });
    expect(body).toContain('>Post<');
    expect(body).toContain('>Note<');
    expect(body).toContain('href="/writing"');
  });
});
