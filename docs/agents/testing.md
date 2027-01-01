# Testing expectations

Use these rules for test work.

## Test commands

- Unit tests: `pnpm test:unit` (Vitest, `ENVIRONMENT=test` so varlock loads `.env.test`)
- Integration tests: `pnpm test:integration` (Playwright)
- Repo guard scripts: `pnpm test:scripts` (`node --test`)
- Performance: `pnpm test:perf` (Lighthouse CI, `scripts/lighthouse.mjs`)

## Performance and accessibility

- Accessibility is gated by the axe sweep in `tests/color-scheme.test.ts`: every route meets WCAG 2.2 AA in both Color Schemes. Add new routes to its `PAGES`. It runs again with the Halloween Accent forced on, and `src/styles/accent-contrast.test.ts` checks both accents against every surface.
- `pnpm test:perf` builds the site with the e2e env (`tests/helpers/e2e-env.ts`), serves it against the fake services and runs Lighthouse three times per route on mobile and desktop. `lighthouserc.json` holds the routes and the thresholds (category scores, LCP, CLS, TBT), asserted on the median run. Open `.lighthouseci/<form factor>/*.html` for the full reports.
- Umami and Sentry load a stub from the fake services during Lighthouse runs, so the real analytics script's cost and INP only show in field data (PageSpeed Insights or CrUX for the live site).
- LCP is budgeted at 3.0 s locally, not Google's 2.5 s: the local server speaks HTTP/1.1, which Lighthouse simulates as up to six connections with their own setup and slow start, so mobile LCP reads up to about a second worse than on the HTTP/2 live site. The same budget applies to desktop, where LCP is well under a second and the performance score catches regressions first. Treat the local run as a regression guard; judge the 2.5 s target with PageSpeed Insights on the live site, rerun a few times, since a single run can be an outlier.

## File layout

- Unit tests sit next to the source as `{name}.test.ts` (Vitest includes `src/**/*.{test,spec}.{js,ts}`).
- Route tests sit in the route folder without the `+` (`page.server.test.ts`, `server.test.ts`).
- Playwright specs live in `tests/`; shared helpers in `tests/helpers/`.
- Redis-backed code is tested against `src/lib/server/testing/fake-ioredis.ts`, never a real Redis.
- E2E runs never reach Wallabag, Bandcamp or Jelu: Playwright starts `tests/helpers/fake-services/server.mjs`, which serves fixed articles, albums and books, and points `WALLABAG_URL`, `BANDCAMP_URL` and `JELU_URL` at it. Assert against the exports of `fixture.ts`.
- E2E and Lighthouse builds serve the Posts and Notes in `tests/fixtures/writing` instead of the real ones. Assert against `tests/helpers/writing-fixtures.ts`.

## Coverage expectations

- Include happy-path and negative-path tests.
- Cover validation failures, not-found behavior, permission failures, and dependency failures where relevant.
- Keep tests deterministic and isolated.

## Scope

- Services: cover public methods.
- Routes/handlers: cover success and failure responses.
- Components: cover key user interactions and edge states.
