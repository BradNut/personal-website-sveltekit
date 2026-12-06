// Builds the site, serves it against the fake Wallabag and Bandcamp (the same setup as e2e), and runs Lighthouse CI
// over the routes in `lighthouserc.json`, once on a throttled mobile profile and once on desktop. Assertions live in
// `lighthouserc.json`; reports land in `.lighthouseci/<form factor>/`. Uses Playwright's Chromium unless CHROME_PATH is set.

import { spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { E2E_SERVER_ENV } from '../tests/helpers/e2e-env.ts';
import { FAKE_WALLABAG } from '../tests/helpers/fake-services/fixture.ts';

export const APP_URL = 'http://localhost:4173/';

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

const require = createRequire(import.meta.url);

/** The entry file of a package's CLI, run with this Node so nothing depends on PATH. */
function cliOf(pkg, bin) {
  const manifestPath = require.resolve(`${pkg}/package.json`);
  const { bin: bins } = require(manifestPath);
  return path.join(path.dirname(manifestPath), typeof bins === 'string' ? bins : bins[bin]);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function isUp(url) {
  try {
    return (await fetch(url)).ok;
  } catch {
    return false;
  }
}

/** Polls `url` every half second until it responds, giving up at `deadline`. */
async function waitFor(url, deadline = Date.now() + 60_000) {
  if (await isUp(url)) return;
  if (Date.now() > deadline) throw new Error(`${url} did not respond in time`);
  await sleep(500);
  return waitFor(url, deadline);
}

async function main() {
  const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const env = { ...process.env, ...LIGHTHOUSE_ENV, CHROME_PATH: process.env.CHROME_PATH || chromium.executablePath() };
  const node = (args, options = {}) => ({ args, options: { cwd: projectRoot, env, ...options } });
  const run = ({ args, options }) => spawnSync(process.execPath, args, { ...options, stdio: 'inherit' }).status ?? 1;
  const vite = cliOf('vite', 'vite');

  if (run(node([cliOf('@sveltejs/kit', 'svelte-kit'), 'sync'])) !== 0 || run(node([vite, 'build'])) !== 0) {
    process.exitCode = 1;
    return;
  }

  const servers = [
    spawn(process.execPath, ['tests/helpers/fake-services/server.mjs', `${FAKE_WALLABAG.port}`], { cwd: projectRoot, env, stdio: 'ignore' }),
    spawn(process.execPath, [vite, 'preview'], { cwd: projectRoot, env, stdio: 'ignore' }),
  ];

  try {
    await waitFor(`${FAKE_WALLABAG.url}/healthz`);
    await waitFor(APP_URL);
    const lhci = cliOf('@lhci/cli', 'lhci');
    const failed = FORM_FACTORS.filter((formFactor) => {
      console.log(`\nLighthouse (${formFactor})`);
      return run(node([lhci, ...lhciArgs(formFactor)])) !== 0;
    });
    if (failed.length > 0) {
      console.error(`\nLighthouse assertions failed for: ${failed.join(', ')}. Reports are in .lighthouseci/.`);
      process.exitCode = 1;
    }
  } finally {
    for (const server of servers) server.kill();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
