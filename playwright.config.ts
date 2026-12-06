import type { PlaywrightTestConfig } from '@playwright/test';
import { E2E_SERVER_ENV } from './tests/helpers/e2e-env.ts';
import { FAKE_WALLABAG } from './tests/helpers/fake-services/fixture.ts';

const config: PlaywrightTestConfig = {
  webServer: [
    {
      command: `node tests/helpers/fake-services/server.mjs ${FAKE_WALLABAG.port}`,
      url: `${FAKE_WALLABAG.url}/healthz`,
      reuseExistingServer: false,
    },
    {
      command: 'pnpm -s exec svelte-kit sync && pnpm run build && pnpm run preview',
      port: 4173,
      timeout: 180_000,
      // Never reuse a running server: it could be reading real Wallabag data instead of the fake.
      reuseExistingServer: false,
      // The fake services' env, with Redis off (see e2e-env.ts).
      env: E2E_SERVER_ENV,
    },
  ],
  testDir: 'tests',
  testMatch: /(.+\.)?(test|spec)\.[jt]s/,
  use: {
    baseURL: 'http://localhost:4173',
  },
  reporter: 'html',
  // Run on main browsers: Chromium (Chrome), Firefox, WebKit (Safari)
  projects: [
    {
      name: 'chromium',
      use: { browserName: 'chromium' },
    },
    {
      name: 'firefox',
      use: { browserName: 'firefox' },
    },
    {
      name: 'webkit',
      use: { browserName: 'webkit' },
    },
  ],
};

export default config;
