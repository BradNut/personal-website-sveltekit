import { isWritingTag, RESERVED_WRITING_SLUGS, WRITING_KINDS, WRITING_TAGS, type WritingKind, type WritingTag } from '../../constants/writing.ts';
import type { WritingPiece } from '../../types/writing.ts';

/*
 * Every rule about Posts and Notes: which fields are valid, which pieces readers may see, and in what order.
 * Relative imports, not `#lib`, because the Vite config loads this file too (see vite-plugin.ts).
 */

/** A piece as read from its folder, before validation. */
export interface WritingSource {
  /** The folder name. */
  slug: string;
  /** The path to name in errors. */
  file: string;
  /** The frontmatter fields, if there are any. */
  fields: Record<string, unknown> | undefined;
  /** The text before the first heading, used to describe a Note that has no description. */
  openingText: string;
}

interface WritingCollection {
  /** Every visible piece, newest first. */
  pieces: WritingPiece[];
  latest(count: number): WritingPiece[];
  find(slug: string): WritingPiece | undefined;
  /** The visible pieces with a Writing Tag; empty for an unknown tag. */
  withTag(tag: string): WritingPiece[];
}

interface WritingGroups {
  posts: WritingPiece[];
  notes: WritingPiece[];
}

const FIELDS: ReadonlySet<string> = new Set(['kind', 'title', 'date', 'description', 'updated', 'tags', 'draft']);
const KINDS: readonly unknown[] = Object.values(WRITING_KINDS);
const SLUG_FORMAT = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DAY_FORMAT = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;
const FALLBACK_DESCRIPTION_LENGTH = 160;

/** The calendar day of `date` in UTC, as YYYY-MM-DD. */
function dayOf(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Whether `value` is a real YYYY-MM-DD calendar day (2026-02-30 isn't). */
function isDay(value: unknown): value is string {
  if (typeof value !== 'string' || !DAY_FORMAT.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && dayOf(date) === value;
}

function isText(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '';
}

/** A field's value as an error shows it, readable even when it's a list or a map. */
function shown(value: unknown): string {
  return JSON.stringify(value);
}

function isKind(value: unknown): value is WritingKind {
  return KINDS.includes(value);
}

/** The start of the opening text, cut at a word when it's long. */
function describeFrom(openingText: string): string {
  const text = openingText.replace(/\s+/g, ' ').trim();
  if (text.length <= FALLBACK_DESCRIPTION_LENGTH) return text;
  const cut = text.slice(0, FALLBACK_DESCRIPTION_LENGTH);
  return `${cut.slice(0, cut.lastIndexOf(' ')).trimEnd() || cut}…`;
}

function slugProblems(slug: string): string[] {
  if (RESERVED_WRITING_SLUGS.has(slug)) return [`the folder name "${slug}" is reserved`];
  if (!SLUG_FORMAT.test(slug)) return [`the folder name "${slug}" must be lowercase words joined by hyphens`];
  return [];
}

function dateProblems({ date, updated, draft }: Record<string, unknown>, today: Date): string[] {
  const problems: string[] = [];
  if (date === undefined) problems.push('"date" is missing');
  else if (!isDay(date)) problems.push(`"date" must be a real day written as YYYY-MM-DD, not ${shown(date)}`);
  // One day of slack: the author's day can start before the build server's
  else if (draft !== true && date > dayOf(new Date(today.getTime() + DAY_MS)))
    problems.push(`"date" is in the future (${date}); use a draft until then`);

  if (updated === undefined) return problems;
  if (!isDay(updated)) problems.push(`"updated" must be a real day written as YYYY-MM-DD, not ${shown(updated)}`);
  else if (isDay(date) && updated < date) problems.push(`"updated" (${updated}) is before "date" (${date})`);
  return problems;
}

function tagProblems(tags: unknown): string[] {
  if (tags === undefined) return [];
  if (!Array.isArray(tags)) return ['"tags" must be a list, such as [svelte, css]'];
  return tags
    .filter((tag) => !isWritingTag(tag))
    .map((tag) => `${shown(tag)} is not a Writing Tag; use one of ${Object.keys(WRITING_TAGS).join(', ')}`);
}

function textProblems({ kind, title, description }: Record<string, unknown>): string[] {
  const problems: string[] = [];
  if (kind === undefined) problems.push('"kind" is missing');
  else if (!isKind(kind)) problems.push(`"kind" must be ${KINDS.join(' or ')}, not ${shown(kind)}`);
  if (title === undefined) problems.push('"title" is missing');
  else if (!isText(title)) problems.push('"title" must be text');
  if (description === undefined) {
    if (kind === WRITING_KINDS.POST) problems.push('"description" is missing; every Post needs one');
  } else if (!isText(description)) problems.push('"description" must be text');
  return problems;
}

function problemsOf({ slug, fields = {} }: WritingSource, today: Date): string[] {
  // A misspelled optional field would otherwise go unnoticed, and a misspelled "draft" would publish the piece
  const unknownFields = Object.keys(fields).filter((field) => !FIELDS.has(field));
  return [
    ...slugProblems(slug),
    ...unknownFields.map((field) => `"${field}" is not a field; use ${[...FIELDS].join(', ')}`),
    ...textProblems(fields),
    ...dateProblems(fields, today),
    ...tagProblems(fields.tags),
    ...(fields.draft === undefined || typeof fields.draft === 'boolean' ? [] : [`"draft" must be true or false, not ${shown(fields.draft)}`]),
  ];
}

/** Turns valid sources into pieces, or throws one error listing every file and what is wrong with it. */
export function parseWriting(sources: WritingSource[], today: Date): WritingPiece[] {
  const problems = sources.flatMap((source) => problemsOf(source, today).map((problem) => `${source.file}: ${problem}`));
  if (problems.length > 0) throw new Error(`Invalid writing:\n${problems.join('\n')}`);

  return sources.map(({ slug, fields, openingText }) => {
    // Checked field by field above
    const { kind, title, date, updated, description, tags = [], draft = false } = fields as unknown as Omit<WritingPiece, 'slug'>;
    return {
      slug,
      kind,
      title,
      date,
      ...(updated && { updated }),
      description: description ?? (describeFrom(openingText) || title),
      tags: [...new Set<WritingTag>(tags)],
      draft,
    };
  });
}

/** Newest first; pieces from the same day are in title order, so the order never depends on the file system. */
function byNewest(a: WritingPiece, b: WritingPiece): number {
  return b.date.localeCompare(a.date) || a.title.localeCompare(b.title);
}

/** The pieces readers can see. Drafts are left out everywhere unless `showDrafts` is set. */
export function createWritingCollection(allPieces: WritingPiece[], { showDrafts }: { showDrafts: boolean }): WritingCollection {
  const pieces = allPieces.filter((piece) => showDrafts || !piece.draft).sort(byNewest);
  return {
    pieces,
    latest: (count) => pieces.slice(0, count),
    find: (slug) => pieces.find((piece) => piece.slug === slug),
    withTag: (tag) => pieces.filter((piece) => (piece.tags as readonly string[]).includes(tag)),
  };
}

export function groupByKind(pieces: WritingPiece[]): WritingGroups {
  return {
    posts: pieces.filter(({ kind }) => kind === WRITING_KINDS.POST),
    notes: pieces.filter(({ kind }) => kind === WRITING_KINDS.NOTE),
  };
}
