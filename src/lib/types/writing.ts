import type { WritingKind, WritingTag } from '#lib/constants/writing.ts';

/** A Post or Note's details, without its content. Dates are calendar days (YYYY-MM-DD). */
export interface WritingPiece {
  slug: string;
  kind: WritingKind;
  title: string;
  date: string;
  /** Set by hand when the piece changed meaningfully. */
  updated?: string;
  /** Written by hand for a Post; may come from the opening text for a Note. */
  description: string;
  tags: WritingTag[];
  draft: boolean;
}
