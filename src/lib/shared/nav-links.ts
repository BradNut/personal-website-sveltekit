export type NavLink = {
  label: string;
  href: string;
};

/** Sections in the header navigation, in display order. */
export const HEADER_NAV_LINKS = [
  { label: 'Home', href: '/' },
  { label: 'About', href: '/about' },
  { label: 'Articles', href: '/articles' },
  { label: 'Portfolio', href: '/portfolio' },
  { label: 'Uses', href: '/uses' },
] as const satisfies readonly NavLink[];

/**
 * Whether the reader is inside the section a nav link points to.
 * Home matches only the site root; every other section also matches its sub-pages,
 * so Articles stays active on every page of the article list.
 */
export function isNavLinkActive(pathname: string, href: string): boolean {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (href === '/') return path === '/';
  return path === href || path.startsWith(`${href}/`);
}
