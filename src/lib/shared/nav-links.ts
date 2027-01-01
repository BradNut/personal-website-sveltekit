import { READING_PATH } from '#lib/constants/reading.ts';
import { WRITING_PATH } from '#lib/constants/writing.ts';
import type { NavLink } from '#lib/types/nav-link.ts';

/** The article list; links straight to its first page because `/articles` only redirects there. */
export const ARTICLES_NAV_LINK = { label: 'Articles', href: '/articles/1', section: '/articles' } as const satisfies NavLink;

export const WRITING_NAV_LINK = { label: 'Writing', href: WRITING_PATH, section: WRITING_PATH } as const satisfies NavLink;

/** Only in the footer: the header stays at six links. */
export const READING_NAV_LINK = { label: 'Reading', href: READING_PATH, section: READING_PATH } as const satisfies NavLink;

/** Sections in the header navigation, in display order. */
export const HEADER_NAV_LINKS = [
  { label: 'Home', href: '/', section: '/' },
  { label: 'About', href: '/about', section: '/about' },
  WRITING_NAV_LINK,
  ARTICLES_NAV_LINK,
  { label: 'Portfolio', href: '/portfolio', section: '/portfolio' },
  { label: 'Uses', href: '/uses', section: '/uses' },
] as const satisfies readonly NavLink[];

/** Drops trailing slashes but keeps the root `/`. A loop, not a regex, so long paths can't backtrack. */
function withoutTrailingSlashes(pathname: string): string {
  let end = pathname.length;
  while (end > 1 && pathname[end - 1] === '/') end--;
  return pathname.slice(0, end);
}

/**
 * Whether the reader is inside a site section.
 * Home (`/`) matches only the site root; every other section also matches its sub-pages,
 * so Articles stays active on every page of the article list.
 */
export function isNavLinkActive(pathname: string, section: string): boolean {
  const path = withoutTrailingSlashes(pathname);
  if (section === '/') return path === '/';
  return path === section || path.startsWith(`${section}/`);
}
