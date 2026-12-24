import type { WritingPiece } from '#lib/types/writing.ts';

/** Stands in for `virtual:writing-pieces` in route tests: two published pieces and a draft. */
export const TEST_PIECES: WritingPiece[] = [
  {
    slug: 'first-note',
    kind: 'note',
    title: 'First note',
    date: '2026-01-01',
    description: 'A note.',
    tags: ['css'],
    draft: false,
  },
  {
    slug: 'a-post',
    kind: 'post',
    title: 'Tags & <angles>, "quoted"',
    date: '2026-02-01',
    updated: '2026-02-03',
    description: "Bradley's <b> & ]]> text",
    tags: ['css', 'svelte'],
    draft: false,
  },
  {
    slug: 'secret-draft',
    kind: 'post',
    title: 'Secret draft',
    date: '2026-03-01',
    description: 'Not finished.',
    tags: ['css', 'testing'],
    draft: true,
  },
];
