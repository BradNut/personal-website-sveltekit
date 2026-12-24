import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { compile_text } from 'mdsvex/compile';
import { read_metadata } from 'mdsvex/host';
import type { Plugin, ResolvedConfig } from 'vite';
import { createWritingCollection, parseWriting, type WritingSource } from './collection.ts';

const PIECES_ID = 'virtual:writing-pieces';
const CONTENT_ID = 'virtual:writing-content';
const VIRTUAL_IDS: ReadonlySet<string> = new Set([PIECES_ID, CONTENT_ID]);
const PIECE_FILE = 'index.md';

const resolvedId = (id: string) => `\0${id}`;

async function readSource(directory: string, slug: string, root: string): Promise<WritingSource> {
  const file = path.join(directory, slug, PIECE_FILE);
  const name = path.relative(root, file);
  if (!existsSync(file)) throw new Error(`Invalid writing:\n${name}: the file is missing`);
  const raw = readFileSync(file, 'utf8');
  try {
    const { sections } = await compile_text(raw, { code_blocks: false });
    // Depth 0 is the text before the first heading
    const openingText = sections.find(({ depth }) => depth === 0)?.text ?? '';
    return { slug, file: name, fields: read_metadata(raw, undefined, file), openingText };
  } catch (error) {
    throw new Error(`Invalid writing:\n${name}: ${error instanceof Error ? error.message : error}`, { cause: error });
  }
}

/** Reads and validates every piece in `directory`, one folder per piece. Throws when any is invalid. */
export async function readWriting(directory: string, root: string, today = new Date()) {
  if (!existsSync(directory)) return [];
  const folders = readdirSync(directory, { withFileTypes: true }).filter((entry) => entry.isDirectory());
  return parseWriting(await Promise.all(folders.map(({ name }) => readSource(directory, name, root))), today);
}

/**
 * Serves the Posts and Notes in `directory` to the app as two modules, declared in src/ambient.d.ts:
 * `virtual:writing-pieces` has their details, and `virtual:writing-content` imports each one's content on demand.
 * An invalid piece fails the build. Drafts never get into a build, not even as an unused file.
 */
export function writing({ directory }: { directory: string }): Plugin {
  let config: ResolvedConfig;
  let folder: string;

  async function visiblePieces() {
    return createWritingCollection(await readWriting(folder, config.root), { showDrafts: config.command === 'serve' }).pieces;
  }

  return {
    name: 'writing',
    enforce: 'pre',
    configResolved(resolved) {
      config = resolved;
      folder = path.resolve(resolved.root, directory);
    },
    configureServer(server) {
      server.watcher.add(folder);
      server.watcher.on('all', (_event, file) => {
        if (path.basename(file) !== PIECE_FILE || !file.startsWith(folder + path.sep)) return;
        for (const environment of Object.values(server.environments)) {
          // All of it: after an invalid piece, modules that failed because of it would keep their error once it's fixed
          environment.moduleGraph.invalidateAll();
          environment.hot.send({ type: 'full-reload' });
        }
      });
    },
    resolveId(id, importer) {
      if (VIRTUAL_IDS.has(id)) return resolvedId(id);
      // Ask enhanced-img for a range of widths for images in Markdown, instead of only 1x and 2x
      if (importer?.split('?')[0].endsWith('.md') && id.endsWith('?enhanced')) {
        return this.resolve(`${id}&imgSizes=true`, importer, { skipSelf: true });
      }
    },
    async load(id) {
      if (id === resolvedId(PIECES_ID)) return `export const pieces = ${JSON.stringify(await visiblePieces())};`;
      if (id === resolvedId(CONTENT_ID)) {
        const imports = (await visiblePieces()).map(({ slug }) => {
          const file = path.join(folder, slug, PIECE_FILE);
          return `${JSON.stringify(slug)}: () => import(${JSON.stringify(file)})`;
        });
        return `export const content = {${imports.join(', ')}};`;
      }
    },
  };
}
