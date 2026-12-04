/** The `target` value that opens a link in a new browsing context. */
export const NEW_TAB_TARGET = '_blank';

/** What screen readers hear after the name of a link that opens in a new tab. */
export const NEW_TAB_ANNOUNCEMENT = '(opens in a new tab)';

export function opensInNewTab(target: string | undefined): boolean {
  return target === NEW_TAB_TARGET;
}

/** `rel` tokens every new-tab link needs, so the opened page gets neither `window.opener` nor a referrer. */
const NEW_TAB_REL_TOKENS = ['noopener', 'noreferrer'] as const;

/** The `rel` for a new-tab link that needs nothing else. */
export const NEW_TAB_REL = NEW_TAB_REL_TOKENS.join(' ');

/** The given `rel` with any missing new-tab tokens appended. */
export function newTabRel(rel: string | undefined): string {
  const tokens = rel?.split(/\s+/).filter(Boolean) ?? [];
  const missing = NEW_TAB_REL_TOKENS.filter((token) => !tokens.includes(token));
  return [...tokens, ...missing].join(' ');
}
