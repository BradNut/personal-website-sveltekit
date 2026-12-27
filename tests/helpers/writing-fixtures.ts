/** The Posts and Notes in `tests/fixtures/writing`, which e2e and Lighthouse builds serve (WRITING_FIXTURES in e2e-env.ts). */
const POST_WITH_EVERYTHING = { title: 'Fixture post with everything', path: '/writing/post-with-everything' } as const;
const PLAIN_POST = { title: 'Fixture plain post: <b>, "quotes" & more', path: '/writing/plain-post' } as const;
const RECENT_NOTE = { title: 'Fixture recent note', path: '/writing/recent-note' } as const;
const OLDER_NOTE = { title: 'Fixture older note', path: '/writing/older-note' } as const;

export const WRITING_FIXTURES = {
  postWithEverything: POST_WITH_EVERYTHING,
  /** Text only: no code, images or math. */
  plainPost: PLAIN_POST,
  recentNote: RECENT_NOTE,
  posts: [POST_WITH_EVERYTHING, PLAIN_POST],
  notes: [RECENT_NOTE, OLDER_NOTE],
  newestFirst: [POST_WITH_EVERYTHING, RECENT_NOTE, PLAIN_POST, OLDER_NOTE],
  /** Newer than every published piece, so it would lead every list if it were shown. */
  draft: { title: 'Fixture unfinished draft', path: '/writing/unfinished-draft' },
  /** On one Post, one Note and the draft. */
  sharedTag: { label: 'Svelte', path: '/writing/tags/svelte' },
  /** On the draft only. */
  draftOnlyTag: { path: '/writing/tags/testing' },
} as const;
