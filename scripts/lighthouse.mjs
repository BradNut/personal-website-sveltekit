// Builds the site, serves it against the fake Wallabag and Bandcamp (the same setup as e2e), and runs Lighthouse CI
// over the routes in `lighthouserc.json`, once on a throttled mobile profile and once on desktop. Assertions live in
// `lighthouserc.json`; reports land in `.lighthouseci/<form factor>/`. Uses Playwright's Chromium unless CHROME_PATH is set.

import { spawn, spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { E2E_SERVER_ENV } from '../tests/helpers/e2e-env.ts';
import { FAKE_WALLABAG } from '../tests/helpers/fake-services/fixture.ts';

const APP_URL = 'http://localhost:4173/';

/**
 * Point Umami and the browser Sentry SDK at the fake services, which serve an empty analytics script and accept
 * envelopes, instead of e2e's unresolvable hosts, whose console errors would cost Best Practices points. The stub
 * script costs nothing, so the real Umami script's cost shows only in field data, not here.
 */
export const LIGHTHOUSE_ENV = {
  ...E2E_SERVER_ENV,
  PUBLIC_UMAMI_URL: `${FAKE_WALLABAG.url}/umami/script.js`,
  PUBLIC_SENTRY_URL: `http://public@${new URL(FAKE_WALLABAG.url).host}/1`,
};

const FORM_FACTORS = /** @type {const} */ (['mobile', 'desktop']);

/** The `lhci autorun` arguments for one form factor; mobile is Lighthouse's default profile. */
export function lhciArgs(formFactor) {
  const args = ['autorun', `--upload.outputDir=.lighthouseci/${formFactor}`];
  if (formFactor === 'desktop') args.push('--collect.settings.preset=desktop');
  return args;
}

async function waitFor(url, timeoutMs = 60_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      // Not listening yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`${url} did not respond within ${timeoutMs / 1000}s`);
}

async function main() {
  const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const env = { ...process.env, ...LIGHTHOUSE_ENV, CHROME_PATH: process.env.CHROME_PATH || chromium.executablePath() };
  const run = (command, args) => spawnSync(command, args, { cwd: projectRoot, env, stdio: 'inherit' }).status ?? 1;

  if (run('pnpm', ['-s', 'exec', 'svelte-kit', 'sync']) !== 0 || run('pnpm', ['run', 'build']) !== 0) {
    process.exitCode = 1;
    return;
  }

  const servers = [
    spawn('node', ['tests/helpers/fake-services/server.mjs', `${FAKE_WALLABAG.port}`], { cwd: projectRoot, env, stdio: 'ignore' }),
    spawn('pnpm', ['run', 'preview'], { cwd: projectRoot, env, stdio: 'ignore', detached: true }),
  ];
  const stopServers = () => {
    servers[0].kill();
    // pnpm runs vite as a child, so signal the whole process group.
    try {
      process.kill(-servers[1].pid);
    } catch {
      // Already gone.
    }
  };

  try {
    await waitFor(`${FAKE_WALLABAG.url}/healthz`);
    await waitFor(APP_URL);
    const failed = FORM_FACTORS.filter((formFactor) => {
      console.log(`\nLighthouse (${formFactor})`);
      return run('pnpm', ['exec', 'lhci', ...lhciArgs(formFactor)]) !== 0;
    });
    if (failed.length > 0) {
      console.error(`\nLighthouse assertions failed for: ${failed.join(', ')}. Reports are in .lighthouseci/.`);
      process.exitCode = 1;
    }
  } finally {
    stopServers();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
