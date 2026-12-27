import {
  captureException,
  type ErrorEvent,
  getIsolationScope,
  init,
  type NodeOptions,
  requestDataIntegration,
  withIsolationScope,
} from '@sentry/node';
import { describe, expect, it } from 'vitest';
import { SENTRY_DATA_COLLECTION } from './sentry-data-collection.ts';

/** The report a real Sentry client would send for an error during a visitor's request. */
function reportFor(options: Pick<NodeOptions, 'dataCollection'>): ErrorEvent {
  const reports: ErrorEvent[] = [];
  init({
    dsn: 'https://key@bugsink.example.com/1',
    ...options,
    defaultIntegrations: false,
    integrations: [requestDataIntegration()],
    beforeSend: (report) => {
      reports.push(report);
      return null;
    },
  });
  withIsolationScope(() => {
    getIsolationScope().setSDKProcessingMetadata({
      ipAddress: '203.0.113.7',
      normalizedRequest: {
        method: 'GET',
        url: 'https://example.com/articles',
        headers: { cookie: 'theme=dark', 'user-agent': 'Visitor Browser', 'x-forwarded-for': '203.0.113.7' },
      },
    });
    captureException(new Error('boom'));
  });
  const [report] = reports;
  if (!report) throw new Error('Sentry did not process the error');
  return report;
}

describe('SENTRY_DATA_COLLECTION', () => {
  it('keeps the IP address, cookies and headers out of a report', () => {
    const report = reportFor({ dataCollection: SENTRY_DATA_COLLECTION });

    expect(report.user?.ip_address).toBeUndefined();
    expect(report.request?.cookies).toBeUndefined();
    expect(report.request?.headers).toBeUndefined();
    expect(JSON.stringify(report.request)).not.toMatch(/203\.0\.113\.7|theme|Visitor Browser/);
  });

  it('keeps the method and URL, which help debugging', () => {
    expect(reportFor({ dataCollection: SENTRY_DATA_COLLECTION }).request).toMatchObject({ method: 'GET', url: 'https://example.com/articles' });
  });

  it('is needed: the SDK collects all of them by default', () => {
    const report = reportFor({});

    expect(report.user?.ip_address).toBe('203.0.113.7');
    expect(report.request?.cookies).toEqual({ theme: 'dark' });
    expect(report.request?.headers).toMatchObject({ 'user-agent': 'Visitor Browser' });
  });

  it('leaves request and response bodies out', () => {
    expect(SENTRY_DATA_COLLECTION.httpBodies).toEqual([]);
  });
});
