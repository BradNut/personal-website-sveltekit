// Fails when a component's styles use a palette token (`var(--white)`) or a literal color (`#fff`,
// `rgba(...)`) instead of a role token. Palette tokens are read from the `/* Palette */` block of
// src/styles/global.pcss, the only file allowed to use them. Scans the `<style>` blocks of every
// .svelte file under src/ and every other .pcss file under src/styles/.
// Why: docs/adr/0002-color-scheme-via-light-dark-role-tokens.md

import { globSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const GLOBAL_STYLES = 'src/styles/global.pcss';

/** Always dark: it renders the social preview image, not a page (see the ADR). */
export const EXEMPT_FILES = new Set(['src/lib/components/social-image-card.svelte']);

const literalColor = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(/gi;
const styleBlock = /<style\b[^>]*>([\s\S]*?)<\/style>/g;

/** The palette token names (without `--`) declared in the global stylesheet's Palette block. */
export function readPaletteTokens(globalStyles) {
  const block = /\/\*\s*Palette\s*\*\/([\s\S]*?)(?:\n\s*\n|\/\*)/.exec(globalStyles);
  if (!block) throw new Error(`No "/* Palette */" block found in ${GLOBAL_STYLES}`);
  return [...block[1].matchAll(/--([\w-]+)\s*:/g)].map((match) => match[1]);
}

/** The parts of a file that hold styles, as `[startLine, text]` pairs (1-based lines). */
function styleSections(file, content) {
  if (file.endsWith('.pcss')) return [[1, content]];
  return [...content.matchAll(styleBlock)].map((match) => {
    const start = match.index + match[0].indexOf(match[1]);
    return [content.slice(0, start).split('\n').length, match[1]];
  });
}

export function findColorViolations(file, content, paletteTokens) {
  if (EXEMPT_FILES.has(file) || file === GLOBAL_STYLES) return [];
  const palette = new RegExp(`var\\(\\s*--(?:${paletteTokens.join('|')})\\s*[,)]`, 'g');
  const findings = [];
  for (const [startLine, text] of styleSections(file, content)) {
    text.split('\n').forEach((line, index) => {
      // Comments may name colors when explaining a choice
      const code = line.replace(/\/\*.*?\*\//g, '').replace(/^\s*\/\/.*$/, '');
      for (const [match] of code.matchAll(palette)) {
        findings.push({ file, line: startLine + index, match, reason: 'palette token; use a role token' });
      }
      for (const [match] of code.matchAll(literalColor)) {
        findings.push({ file, line: startLine + index, match, reason: 'literal color; use a role token' });
      }
    });
  }
  return findings;
}

function main() {
  const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const read = (file) => readFileSync(path.join(projectRoot, file), 'utf8');
  const paletteTokens = readPaletteTokens(read(GLOBAL_STYLES));
  const files = globSync(['src/**/*.svelte', 'src/styles/**/*.pcss'], { cwd: projectRoot })
    .map((file) => file.split(path.sep).join('/'))
    .sort();
  const findings = files.flatMap((file) => findColorViolations(file, read(file), paletteTokens));
  if (findings.length === 0) {
    console.log(`Color tokens: ${files.length} files checked, all colors use role tokens.`);
    return;
  }
  for (const { file, line, match, reason } of findings) console.error(`${file}:${line}  ${match}  (${reason})`);
  console.error(`\n${findings.length} color(s) bypass the role tokens. Add or reuse a role token in ${GLOBAL_STYLES}.`);
  process.exitCode = 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
