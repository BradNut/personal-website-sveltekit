import { describe, expect, it, vi } from 'vitest';
import type { WritingPiece } from '#lib/types/writing.ts';

vi.mock('./$types', () => ({}));
vi.mock('$app/env', () => ({ dev: false }));
vi.mock('virtual:writing-pieces', async () => ({ pieces: (await import('#lib/server/testing/writing-pieces.ts')).TEST_PIECES }));

import { isReportableError } from '#lib/shared/reportable-error.ts';
import { load as loadList } from './+page.server.ts';
import { load as loadPiece } from './[slug]/+page.server.ts';
import { load as loadTag } from './tags/[tag]/+page.server.ts';

type Groups = { posts: WritingPiece[]; notes: WritingPiece[] };

const slugs = (pieces: WritingPiece[]) => pieces.map(({ slug }) => slug);

function eventFor(path: string, params = {}) {
  const url = new URL(path, 'http://localhost');
  // Sentry wraps every load and reads the request and route
  return { url, params, request: new Request(url), route: { id: path }, setHeaders: () => {} } as never;
}

describe('/writing', () => {
  it('groups the published pieces by kind', async () => {
    const { posts, notes } = (await loadList(eventFor('/writing'))) as Groups;
    expect(slugs(posts)).toEqual(['a-post']);
    expect(slugs(notes)).toEqual(['first-note']);
  });
});

describe('/writing/[slug]', () => {
  it('loads a piece and describes it as an article', async () => {
    const { piece, metaTagsChild } = (await loadPiece(eventFor('/writing/a-post', { slug: 'a-post' }))) as {
      piece: WritingPiece;
      metaTagsChild: { title: string; openGraph: object };
    };
    expect(piece.slug).toBe('a-post');
    expect(metaTagsChild.title).toBe('Tags & <angles>, "quoted"');
    expect(metaTagsChild.openGraph).toMatchObject({ type: 'article', article: { publishedTime: '2026-02-01', modifiedTime: '2026-02-03' } });
  });

  it.each(['no-such-piece', 'secret-draft', 'tags'])('answers 404 for %s without reporting an error', async (slug) => {
    const load = async () => loadPiece(eventFor(`/writing/${slug}`, { slug }));
    const error = await load().catch((thrown) => thrown);
    expect(error).toMatchObject({ status: 404 });
    expect(isReportableError({ error, status: 404 })).toBe(false);
  });
});

describe('/writing/tags/[tag]', () => {
  it('loads the published pieces with a Writing Tag', async () => {
    const { posts, notes, label } = (await loadTag(eventFor('/writing/tags/css', { tag: 'css' }))) as Groups & { label: string };
    expect(label).toBe('CSS');
    expect(slugs(posts)).toEqual(['a-post']);
    expect(slugs(notes)).toEqual(['first-note']);
  });

  it.each([
    ['cooking', 'is not a Writing Tag'],
    ['typescript', 'no piece uses'],
    ['testing', 'only a draft uses'],
  ])('answers 404 for %s, which %s', async (tag) => {
    const load = async () => loadTag(eventFor(`/writing/tags/${tag}`, { tag }));
    await expect(load()).rejects.toMatchObject({ status: 404 });
  });
});
