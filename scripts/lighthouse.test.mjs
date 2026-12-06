import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { E2E_SERVER_ENV } from '../tests/helpers/e2e-env.ts';
import { FAKE_WALLABAG } from '../tests/helpers/fake-services/fixture.ts';
import { APP_URL, LIGHTHOUSE_ENV, lhciArgs } from './lighthouse.mjs';

describe('lhciArgs', () => {
  it('audits mobile on the default profile', () => {
    assert.deepEqual(lhciArgs('mobile'), ['autorun', '--upload.outputDir=.lighthouseci/mobile']);
  });

  it('audits desktop with the desktop preset into its own report folder', () => {
    assert.deepEqual(lhciArgs('desktop'), ['autorun', '--upload.outputDir=.lighthouseci/desktop', '--collect.settings.preset=desktop']);
  });
});

describe('LIGHTHOUSE_ENV', () => {
  it('points Umami and Sentry at the fake services', () => {
    assert.equal(LIGHTHOUSE_ENV.PUBLIC_UMAMI_URL, `${FAKE_WALLABAG.url}/umami/script.js`);
    const dsn = new URL(LIGHTHOUSE_ENV.PUBLIC_SENTRY_URL);
    assert.equal(dsn.origin, FAKE_WALLABAG.url);
    assert.equal(dsn.username, 'public');
    assert.equal(dsn.pathname, '/1');
  });

  it('keeps every other e2e value, so Lighthouse audits the same fixtures', () => {
    const { PUBLIC_UMAMI_URL, PUBLIC_SENTRY_URL, ...rest } = LIGHTHOUSE_ENV;
    const { PUBLIC_UMAMI_URL: _umami, PUBLIC_SENTRY_URL: _sentry, ...e2eRest } = E2E_SERVER_ENV;
    assert.deepEqual(rest, e2eRest);
  });
});

describe('lighthouserc.json', () => {
  const config = JSON.parse(readFileSync(new URL('../lighthouserc.json', import.meta.url), 'utf8'));

  it('audits only the local preview server', () => {
    for (const url of config.ci.collect.url) assert.equal(new URL(url).origin, new URL(APP_URL).origin);
  });

  it('gates every category and the lab Core Web Vitals', () => {
    const asserted = Object.keys(config.ci.assert.assertions);
    for (const id of [
      'categories:performance',
      'categories:accessibility',
      'categories:best-practices',
      'categories:seo',
      'largest-contentful-paint',
      'cumulative-layout-shift',
      'total-blocking-time',
    ]) {
      assert.ok(asserted.includes(id), `missing assertion for ${id}`);
    }
  });
});

describe('fake services for Lighthouse', () => {
  const port = 4199;
  const base = `http://127.0.0.1:${port}`;
  let server;

  before(async () => {
    const script = fileURLToPath(new URL('../tests/helpers/fake-services/server.mjs', import.meta.url));
    server = spawn(process.execPath, [script, `${port}`], { stdio: 'ignore' });
    for (let attempt = 0; attempt < 50; attempt++) {
      try {
        if ((await fetch(`${base}/healthz`)).ok) return;
      } catch {
        // Not listening yet.
      }
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw new Error('fake services did not start');
  });

  after(() => server.kill());

  it('serves an empty Umami script', async () => {
    const response = await fetch(`${base}/umami/script.js`);
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type') ?? '', /javascript/);
    assert.equal(await response.text(), '');
  });

  it('accepts Sentry envelopes from the app origin only', async () => {
    const response = await fetch(`${base}/api/1/envelope/`, { method: 'POST', body: '{}' });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('access-control-allow-origin'), new URL(APP_URL).origin);
  });

  it('rejects envelopes outside the Sentry path', async () => {
    assert.equal((await fetch(`${base}/api/envelope/`, { method: 'POST', body: '{}' })).status, 404);
    assert.equal((await fetch(`${base}/api/1/envelope/`)).status, 404);
  });
});
