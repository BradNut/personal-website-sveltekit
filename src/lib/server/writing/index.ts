import { pieces } from 'virtual:writing-pieces';
import { dev } from '$app/env';
import { createWritingCollection } from './collection.ts';

/** The site's Posts and Notes. Every page, the feed and the sitemap read them from here, so drafts are hidden in one place. */
export const writing = createWritingCollection(pieces, { showDrafts: dev });
