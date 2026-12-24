/** The two kinds of piece in the Writing section (see GLOSSARY.md). */
export const WRITING_KINDS = { POST: 'post', NOTE: 'note' } as const;
export type WritingKind = (typeof WRITING_KINDS)[keyof typeof WRITING_KINDS];

/** What readers see for each kind. */
export const WRITING_KIND_LABELS = { post: 'Post', note: 'Note' } as const satisfies Record<WritingKind, string>;

/** Every Writing Tag a piece may use: the key is the URL part, the value is what readers see. */
export const WRITING_TAGS = {
  accessibility: 'Accessibility',
  animation: 'Animation',
  css: 'CSS',
  performance: 'Performance',
  'self-hosting': 'Self-hosting',
  svelte: 'Svelte',
  sveltekit: 'SvelteKit',
  testing: 'Testing',
  tooling: 'Tooling',
  typescript: 'TypeScript',
} as const;
export type WritingTag = keyof typeof WRITING_TAGS;

export function isWritingTag(value: unknown): value is WritingTag {
  return typeof value === 'string' && Object.hasOwn(WRITING_TAGS, value);
}

/** Paths directly under `/writing` that belong to other routes, so no piece can use them. */
export const RESERVED_WRITING_SLUGS: ReadonlySet<string> = new Set(['tags', 'rss.xml']);

export const WRITING_PATH = '/writing';
export const WRITING_FEED_PATH = `${WRITING_PATH}/rss.xml`;

/** How many pieces "Latest writing" shows on the home page. */
export const LATEST_WRITING_COUNT = 3;
