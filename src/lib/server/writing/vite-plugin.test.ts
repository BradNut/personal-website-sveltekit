import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readWriting } from './vite-plugin.ts';

const TODAY = new Date('2026-06-15T12:00:00Z');
let root: string;

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), 'writing-'));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

function addPiece(slug: string, content?: string) {
  mkdirSync(path.join(root, slug));
  if (content !== undefined) writeFileSync(path.join(root, slug, 'index.md'), content);
}

const read = () => readWriting(root, root, TODAY);

describe('readWriting', () => {
  it('reads one piece per folder and describes a Note by the text before its first heading', async () => {
    addPiece(
      'a-note',
      '---\nkind: note\ntitle: A note\ndate: 2026-06-01\n---\n\n```ts\nconst code = 1;\n```\n\nSome *styled* text.\n\n## Later\n\nMore.\n',
    );
    writeFileSync(path.join(root, '.gitkeep'), '');

    expect(await read()).toEqual([
      { slug: 'a-note', kind: 'note', title: 'A note', date: '2026-06-01', description: 'Some styled text.', tags: [], draft: false },
    ]);
  });

  it('finds nothing in an empty or missing folder', async () => {
    expect(await read()).toEqual([]);
    expect(await readWriting(path.join(root, 'nowhere'), root, TODAY)).toEqual([]);
  });

  it('names the file when its fields are invalid', async () => {
    addPiece('bad', '---\nkind: note\ntitle: Bad\n---\n\nText.\n');
    await expect(read()).rejects.toThrow('bad/index.md: "date" is missing');
  });

  it('names the file when its fields cannot be read', async () => {
    addPiece('broken', '---\ntitle: One: two\n---\n\nText.\n');
    await expect(read()).rejects.toThrow(/broken\/index\.md: .*quote the value/);
  });

  it('rejects a folder without an index.md', async () => {
    addPiece('empty');
    await expect(read()).rejects.toThrow('empty/index.md: the file is missing');
  });
});
