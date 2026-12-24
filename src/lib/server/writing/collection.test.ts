import { describe, expect, it } from 'vitest';
import type { WritingPiece } from '#lib/types/writing.ts';
import { createWritingCollection, groupByKind, parseWriting, type WritingSource } from './collection.ts';

const TODAY = new Date('2026-06-15T12:00:00Z');

function source(fields: Record<string, unknown> = {}, overrides: Partial<WritingSource> = {}): WritingSource {
  const slug = overrides.slug ?? 'a-piece';
  return {
    slug,
    file: `writing/${slug}/index.md`,
    fields: { kind: 'post', title: 'A piece', date: '2026-06-01', description: 'What it is about.', ...fields },
    openingText: 'The opening text.',
    ...overrides,
  };
}

/** The error message for one source, with `undefined` fields removed as if they were never written. */
function errorOf(fields: Record<string, unknown>, overrides: Partial<WritingSource> = {}): string {
  const written = source(fields, overrides);
  const present = Object.fromEntries(Object.entries(written.fields ?? {}).filter(([, value]) => value !== undefined));
  try {
    parseWriting([{ ...written, fields: present }], TODAY);
  } catch (error) {
    return (error as Error).message;
  }
  return 'valid';
}

function piece(overrides: Partial<WritingPiece>): WritingPiece {
  return { slug: 'a', kind: 'post', title: 'A', date: '2026-01-01', description: 'd', tags: [], draft: false, ...overrides };
}

const slugs = (pieces: WritingPiece[]) => pieces.map(({ slug }) => slug);

describe('parseWriting', () => {
  it('reads every field of a full Post', () => {
    const fields = { updated: '2026-06-02', tags: ['svelte', 'css'], draft: true };
    expect(parseWriting([source(fields)], TODAY)).toEqual([
      {
        slug: 'a-piece',
        kind: 'post',
        title: 'A piece',
        date: '2026-06-01',
        updated: '2026-06-02',
        description: 'What it is about.',
        tags: ['svelte', 'css'],
        draft: true,
      },
    ]);
  });

  it('needs only a kind, title and date for a Note', () => {
    const note = source({}, { fields: { kind: 'note', title: 'Quick', date: '2026-06-01' } });
    expect(parseWriting([note], TODAY)).toEqual([
      { slug: 'a-piece', kind: 'note', title: 'Quick', date: '2026-06-01', description: 'The opening text.', tags: [], draft: false },
    ]);
  });

  it.each([
    ['kind', { kind: undefined }, '"kind" is missing'],
    ['title', { title: undefined }, '"title" is missing'],
    ['date', { date: undefined }, '"date" is missing'],
    ['description on a Post', { description: undefined }, '"description" is missing; every Post needs one'],
  ])('rejects a missing %s', (_, fields, problem) => {
    expect(errorOf(fields)).toBe(`Invalid writing:\nwriting/a-piece/index.md: ${problem}`);
  });

  it.each([
    [{ kind: 'essay' }, '"kind" must be post or note, not "essay"'],
    [{ title: '  ' }, '"title" must be text'],
    [{ title: 2026 }, '"title" must be text'],
    [{ description: '' }, '"description" must be text'],
    [{ date: '2026-02-30' }, '"date" must be a real day written as YYYY-MM-DD, not "2026-02-30"'],
    [{ date: 'June 1' }, '"date" must be a real day written as YYYY-MM-DD, not "June 1"'],
    [{ updated: '2026-6-2' }, '"updated" must be a real day written as YYYY-MM-DD, not "2026-6-2"'],
    [{ updated: '2026-05-31' }, '"updated" (2026-05-31) is before "date" (2026-06-01)'],
    [{ tags: ['svelte', 'cooking'] }, '"cooking" is not a Writing Tag'],
    [{ tags: ['toString'] }, '"toString" is not a Writing Tag'],
    [{ tags: 'svelte' }, '"tags" must be a list'],
    [{ kind: { is: 'post' } }, '"kind" must be post or note, not {"is":"post"}'],
    [{ date: ['2026-06-01'] }, '"date" must be a real day written as YYYY-MM-DD, not ["2026-06-01"]'],
    [{ tags: [{ svelte: true }] }, '{"svelte":true} is not a Writing Tag'],
    [{ draft: 'yes' }, '"draft" must be true or false, not "yes"'],
    [{ drafts: true }, '"drafts" is not a field'],
  ])('rejects %j', (fields, problem) => {
    expect(errorOf(fields)).toContain(`writing/a-piece/index.md: ${problem}`);
  });

  it('accepts an updated date on the publish day', () => {
    expect(errorOf({ updated: '2026-06-01' })).toBe('valid');
  });

  it.each(['tags', 'rss.xml'])('rejects the reserved slug %s', (slug) => {
    expect(errorOf({}, { slug })).toContain(`the folder name "${slug}" is reserved`);
  });

  it.each(['Hello', 'two words', 'a--b', '-a', 'a.b'])('rejects the slug "%s", which is not URL friendly', (slug) => {
    expect(errorOf({}, { slug })).toContain('must be lowercase words joined by hyphens');
  });

  it('rejects a file with no fields at all', () => {
    expect(() => parseWriting([source({}, { fields: undefined })], TODAY)).toThrow('"kind" is missing');
  });

  describe('future publish dates', () => {
    it('allows today and, for time zones ahead of the server, tomorrow', () => {
      expect(errorOf({ date: '2026-06-15' })).toBe('valid');
      expect(errorOf({ date: '2026-06-16' })).toBe('valid');
    });

    it('compares days, not times', () => {
      const lateEvening = new Date('2026-06-15T23:59:59Z');
      expect(() => parseWriting([source({ date: '2026-06-16' })], lateEvening)).not.toThrow();
      expect(() => parseWriting([source({ date: '2026-06-17' })], lateEvening)).toThrow('in the future');
    });

    it('rejects any later day on a published piece but allows it on a draft', () => {
      expect(errorOf({ date: '2026-06-17' })).toContain('"date" is in the future (2026-06-17)');
      expect(errorOf({ date: '2026-06-17', draft: false })).toContain('in the future');
      expect(errorOf({ date: '2026-06-17', draft: true })).toBe('valid');
    });
  });

  it('lists every problem in every file at once', () => {
    const sources = [source({ kind: 'x', tags: ['y'] }, { slug: 'one' }), source({ title: '' }, { slug: 'two' }), source({}, { slug: 'three' })];
    expect(() => parseWriting(sources, TODAY)).toThrow(/one\/index\.md: "kind"[\s\S]*one\/index\.md: "y"[\s\S]*two\/index\.md: "title"/);
    expect(() => parseWriting(sources, TODAY)).not.toThrow(/three/);
  });

  it('keeps one of a repeated Writing Tag', () => {
    expect(parseWriting([source({ tags: ['css', 'css'] })], TODAY)[0].tags).toEqual(['css']);
  });

  describe('description fallback', () => {
    const describeNote = (openingText: string, fields = {}) => {
      const note = { kind: 'note', title: 'Quick', date: '2026-06-01', ...fields };
      return parseWriting([source({}, { fields: note, openingText })], TODAY)[0].description;
    };

    it('prefers a written description', () => {
      expect(describeNote('Opening.', { description: 'Written.' })).toBe('Written.');
    });

    it('cuts long opening text at a word', () => {
      const description = describeNote(`${'word '.repeat(60)}`);
      expect(description).toMatch(/ word…$/);
      expect(description.length).toBeLessThanOrEqual(161);
    });

    it('joins lines into one', () => {
      expect(describeNote('One\n\ntwo')).toBe('One two');
    });

    it('uses the title when a Note opens with no text', () => {
      expect(describeNote('')).toBe('Quick');
    });
  });
});

describe('createWritingCollection', () => {
  const pieces = [
    piece({ slug: 'old', date: '2026-01-01', tags: ['css'] }),
    piece({ slug: 'newest-draft', date: '2026-05-01', draft: true, tags: ['svelte', 'css'] }),
    piece({ slug: 'note', date: '2026-03-01', kind: 'note' }),
    piece({ slug: 'mid', date: '2026-02-01', tags: ['css'] }),
    piece({ slug: 'new', date: '2026-04-01' }),
  ];
  const published = createWritingCollection(pieces, { showDrafts: false });
  const withDrafts = createWritingCollection(pieces, { showDrafts: true });

  it('sorts newest first and hides drafts in production', () => {
    expect(slugs(published.pieces)).toEqual(['new', 'note', 'mid', 'old']);
  });

  it('includes drafts in development', () => {
    expect(slugs(withDrafts.pieces)).toEqual(['newest-draft', 'new', 'note', 'mid', 'old']);
  });

  it('orders pieces from the same day by title', () => {
    const sameDay = [piece({ slug: 'b', title: 'B' }), piece({ slug: 'a', title: 'A' })];
    expect(slugs(createWritingCollection(sameDay, { showDrafts: false }).pieces)).toEqual(['a', 'b']);
  });

  it('gives the newest pieces of both kinds', () => {
    expect(slugs(published.latest(3))).toEqual(['new', 'note', 'mid']);
    expect(createWritingCollection([], { showDrafts: false }).latest(3)).toEqual([]);
  });

  it('finds a piece by slug, but never a hidden draft or an unknown slug', () => {
    expect(published.find('mid')?.slug).toBe('mid');
    expect(published.find('nope')).toBeUndefined();
    expect(published.find('newest-draft')).toBeUndefined();
    expect(withDrafts.find('newest-draft')?.draft).toBe(true);
  });

  it('finds pieces by Writing Tag, with none for an unknown tag or one only drafts use', () => {
    expect(slugs(published.withTag('css'))).toEqual(['mid', 'old']);
    expect(published.withTag('cooking')).toEqual([]);
    expect(published.withTag('svelte')).toEqual([]);
    expect(slugs(withDrafts.withTag('svelte'))).toEqual(['newest-draft']);
  });

  it('groups by kind, keeping the order', () => {
    const { posts, notes } = groupByKind(published.pieces);
    expect(slugs(posts)).toEqual(['new', 'mid', 'old']);
    expect(slugs(notes)).toEqual(['note']);
    expect(groupByKind([])).toEqual({ posts: [], notes: [] });
  });
});
