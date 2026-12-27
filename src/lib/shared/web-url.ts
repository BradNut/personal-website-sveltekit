const WEB_PROTOCOLS: readonly string[] = ['http:', 'https:'];

/** Parses an absolute `http:` or `https:` URL from an outside source; `null` for anything else, so it's never linked to. */
export function parseWebUrl(value: string | null): URL | null {
  const url = URL.parse(value ?? '');
  return url && WEB_PROTOCOLS.includes(url.protocol) ? url : null;
}
