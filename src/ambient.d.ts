// Stop warnings of all imports from your image assets directory.

// Enhanced images (?enhanced) provide a Picture for <enhanced:img>
declare module '#lib/assets/*?enhanced' {
  import type { Picture } from '@sveltejs/enhanced-img';

  const picture: Picture;
  export default picture;
}

// Enhanced images with imagetools directives first, e.g. `?w=960;640&enhanced` (the order enhanced-img itself uses)
declare module '*&enhanced' {
  import type { Picture } from '@sveltejs/enhanced-img';

  const picture: Picture;
  export default picture;
}

// Plain asset imports fallback to string URLs
declare module '#lib/assets/*' {
  const src: string;
  export default src;
}

// The Posts and Notes, served by src/lib/server/writing/vite-plugin.ts
declare module 'virtual:writing-pieces' {
  export const pieces: import('#lib/types/writing.ts').WritingPiece[];
}
declare module 'virtual:writing-content' {
  /** Imports a piece's rendered Markdown, by slug. */
  export const content: Record<string, (() => Promise<{ default: import('svelte').Component }>) | undefined>;
}
