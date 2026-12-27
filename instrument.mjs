import * as Sentry from '@sentry/node';
import 'varlock/auto-load';
import { ENV } from 'varlock/env';
import { SENTRY_DATA_COLLECTION } from '#lib/constants/sentry-data-collection.ts';

// Ensure to call this before importing any other modules!
Sentry.init({
  dsn: ENV.SENTRY_BACKEND_URL,
  environment: ENV.ENVIRONMENT === 'production' ? 'production' : 'development',
  release: `personal-website@${ENV.SITE_VERSION}`,
  spotlight: ENV.ENVIRONMENT !== 'production',
  dataCollection: SENTRY_DATA_COLLECTION,
});
