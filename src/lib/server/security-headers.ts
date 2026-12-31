import type { Handle } from '@sveltejs/kit/hooks';
import { BASELINE_SECURITY_HEADERS, SecurityHeader, STRICT_TRANSPORT_SECURITY_POLICY } from '#lib/constants/security-headers.ts';

/**
 * Sets the baseline headers, plus HSTS when the client reached us over https. Over http an HSTS header already present
 * (e.g. passed through from an upstream `fetch`) is removed: only this app knows the scheme the browser used.
 */
function applySecurityHeaders(headers: Headers, overHttps: boolean): void {
  for (const [name, value] of Object.entries(BASELINE_SECURITY_HEADERS)) {
    headers.set(name, value);
  }
  if (overHttps) headers.set(SecurityHeader.STRICT_TRANSPORT_SECURITY, STRICT_TRANSPORT_SECURITY_POLICY);
  else headers.delete(SecurityHeader.STRICT_TRANSPORT_SECURITY);
}

/**
 * Returns `response` with the security headers set. A response with immutable headers (one passed straight through from
 * `fetch`) is copied, status, headers and body kept, so it can carry them too.
 */
function withSecurityHeaders(response: Response, overHttps: boolean): Response {
  try {
    applySecurityHeaders(response.headers, overHttps);
    return response;
  } catch {
    const copy = new Response(response.body, response);
    applySecurityHeaders(copy.headers, overHttps);
    return copy;
  }
}

/**
 * First in the `handle` sequence, so every response (pages, API routes, `/og` images, error pages and Probe Request
 * 404s) carries the security headers. adapter-node resolves `event.url`'s scheme from `ORIGIN`, so HSTS follows the
 * scheme the browser used.
 */
export const handleSecurityHeaders: Handle = async ({ event, resolve }) => {
  const response = await resolve(event);
  return withSecurityHeaders(response, event.url.protocol === 'https:');
};
