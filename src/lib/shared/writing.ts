import { WRITING_PATH, type WritingTag } from '#lib/constants/writing.ts';

export function writingPiecePath(slug: string): string {
  return `${WRITING_PATH}/${slug}`;
}

export function writingTagPath(tag: WritingTag): string {
  return `${WRITING_PATH}/tags/${tag}`;
}

const dateFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' });

/** A calendar day (YYYY-MM-DD) as readers see it, the same in every time zone: "December 24, 2026". */
export function formatWritingDate(day: string): string {
  return dateFormat.format(new Date(`${day}T00:00:00Z`));
}
