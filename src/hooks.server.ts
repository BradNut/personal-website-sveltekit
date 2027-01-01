import * as Sentry from '@sentry/sveltekit';
import { type Handle, type HandleServerError, sequence } from '@sveltejs/kit/hooks';
import { ENV } from 'varlock/env';
import { SENTRY_DATA_COLLECTION } from '#lib/constants/sentry-data-collection.ts';
import { handleColorSchemeScript } from '#lib/server/color-scheme-script-handle.ts';
import { handleHalloweenAccent } from '#lib/server/halloween-accent-handle.ts';
import { handlePageDataCache } from '#lib/server/page-data-cache.ts';
import { handleProbeRequest } from '#lib/server/probe-request.ts';
import { handleSecurityHeaders } from '#lib/server/security-headers.ts';
import { reportError } from '#lib/shared/error-reporter.ts';
import { dev } from '$app/env';

Sentry.init({
  release: `personal-website@${ENV.PUBLIC_SITE_VERSION}`,
  dsn: `${ENV.SENTRY_BACKEND_URL}`,
  environment: dev ? 'development' : 'production',
  spotlight: dev,
  dataCollection: SENTRY_DATA_COLLECTION,
});

export const handle: Handle = sequence(
  handleSecurityHeaders,
  handleProbeRequest,
  handlePageDataCache,
  handleColorSchemeScript,
  handleHalloweenAccent,
  Sentry.sentryHandle(),
);

export const handleError: HandleServerError = async ({ error, event, kind }) =>
  // Kit 3 passes 4xx (app/framework) errors here too; their status lets reportError skip them.
  reportError({ error, event, status: kind === 'unknown' ? 500 : error.status, capture: Sentry.captureException });
