import type { NavLink } from '#lib/types/nav-link.ts';

/** The article list; links straight to its first page because `/articles` only redirects there. */
export const ARTICLES_NAV_LINK = { label: 'Articles', href: '/articles/1', section: '/articles' } as const satisfies NavLink;

/** Sections in the header navigation, in display order. */
export const HEADER_NAV_LINKS = [
  { label: 'Home', href: '/', section: '/' },
  { label: 'About', href: '/about', section: '/about' },
  ARTICLES_NAV_LINK,
  { label: 'Portfolio', href: '/portfolio', section: '/portfolio' },
  { label: 'Uses', href: '/uses', section: '/uses' },
] as const satisfies readonly NavLink[];

/**
 * Whether the reader is inside a site section.
 * Home (`/`) matches only the site root; every other section also matches its sub-pages,
 * so Articles stays active on every page of the article list.
 */
export function isNavLinkActive(pathname: string, section: string): boolean {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (section === '/') return path === '/';
  return path === section || path.startsWith(`${section}/`);
}
