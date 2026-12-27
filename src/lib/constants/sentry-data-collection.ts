import type { NodeOptions } from '@sentry/node';

/**
 * What the Sentry SDK may collect, shared by its three setups (`hooks.client.ts`, `hooks.server.ts` and
 * `instrument.mjs`). The SDK collects all of these by default. Keep the privacy page in sync.
 */
export const SENTRY_DATA_COLLECTION = {
  /** The visitor's IP address. */
  userInfo: false,
  cookies: false,
  /** Request and response headers, including the user agent and referrer. */
  httpHeaders: false,
  /** Request and response bodies: they add size without helping debug. */
  httpBodies: [],
} satisfies NodeOptions['dataCollection'];
