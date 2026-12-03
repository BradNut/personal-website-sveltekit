import { describe, expect, it } from 'vitest';
import { HEADER_NAV_LINKS, isNavLinkActive } from './nav-links.ts';

describe('isNavLinkActive', () => {
  it('marks Home active only on the site root', () => {
    expect(isNavLinkActive('/', '/')).toBe(true);
    expect(isNavLinkActive('/about', '/')).toBe(false);
    expect(isNavLinkActive('/articles/2', '/')).toBe(false);
  });

  it('marks a section active on its own path', () => {
    expect(isNavLinkActive('/about', '/about')).toBe(true);
    expect(isNavLinkActive('/articles', '/articles')).toBe(true);
  });

  it('keeps Articles active on every page of the article list', () => {
    expect(isNavLinkActive('/articles/1', '/articles')).toBe(true);
    expect(isNavLinkActive('/articles/12', '/articles')).toBe(true);
  });

  it('ignores a trailing slash', () => {
    expect(isNavLinkActive('/articles/', '/articles')).toBe(true);
    expect(isNavLinkActive('/about/', '/about')).toBe(true);
  });

  it('does not match a path that only shares a prefix', () => {
    expect(isNavLinkActive('/articles-archive', '/articles')).toBe(false);
    expect(isNavLinkActive('/user', '/uses')).toBe(false);
  });

  it('does not mark unrelated sections active', () => {
    expect(isNavLinkActive('/portfolio', '/about')).toBe(false);
    expect(isNavLinkActive('/about', '/articles')).toBe(false);
  });
});

describe('HEADER_NAV_LINKS', () => {
  it('lists the header sections in display order, including Articles', () => {
    expect(HEADER_NAV_LINKS.map(({ label, href }) => [label, href])).toEqual([
      ['Home', '/'],
      ['About', '/about'],
      ['Articles', '/articles'],
      ['Portfolio', '/portfolio'],
      ['Uses', '/uses'],
    ]);
  });
});
