# Environment Configuration

Reference: `.env.schema` (varlock; types and validation for every variable below)

## Required

| Variable | Example | Notes |
|---|---|---|
| `ORIGIN` | `https://bradleyshellnut.com` | Public origin for request URLs and the CSRF check. Required in production; optional in the schema. See [Request Origin](./deployment.md#request-origin). |
| `PUBLIC_SITE_URL` | `https://bradleyshellnut.com` | Used in OG image URLs and meta tags. |
| `PUBLIC_SITE_VERSION` | `1.0.0` | App version shown in UI/logs. |
| `WALLABAG_URL` | `<wallabag-url>` | Self-hosted Wallabag base URL. Non-sensitive (inlined at build). Local: Proton Pass `personal-website-wallabag` field `url`. Prod: Coolify build-time env var. Never commit the real hostname. |
| `WALLABAG_CLIENT_ID` | `<id>` | Wallabag OAuth client ID. |
| `WALLABAG_CLIENT_SECRET` | `<secret>` | Wallabag OAuth client secret. |
| `WALLABAG_USERNAME` | `<user>` | Wallabag account username. |
| `WALLABAG_PASSWORD` | `<pass>` | Wallabag account password. |
| `BANDCAMP_URL` | `https://bandcamp.com` | Where the collection page is scraped from. Defaults to Bandcamp; e2e runs point it at the fake services server. |
| `BANDCAMP_USERNAME` | `<username>` | Bandcamp profile username for scraping. |
| `OG_IMAGE_SECRET` | `<secret>` | Signs the social image URLs in the meta tags; `/og` answers 404 to any URL not signed with it. At least 32 characters (`openssl rand -hex 32`). Required when `ENVIRONMENT=production`. Elsewhere, leave it unset: the server makes up a random key at each start. Prod: Coolify env var, available at build time and runtime. Changing it breaks the image URLs that social apps have already saved. |
| `REDIS_URI` | `<redis-uri>` | Redis connection URI. |
| `USE_REDIS_CACHE` | `true` | Enable Redis caching. Always `true` in prod. |
| `PAGE_SIZE` | `6` | Default articles per page. |

## Optional

| Variable | Notes |
|---|---|
| `PUBLIC_SENTRY_URL` | Sentry DSN for browser error tracking. |
| `SENTRY_AUTH_TOKEN` | Sentry auth token for source map uploads. |
| `SENTRY_BACKEND_URL` | Sentry DSN for server-side error tracking. |
| `PUBLIC_UMAMI_URL` | Umami analytics endpoint. |
| `PUBLIC_UMAMI_ID` | Umami website ID. |
| `PUBLIC_UMAMI_DO_NOT_TRACK` | Set `true` to disable tracking in dev. |
| `WALLABAG_MAX_ARTICLES` | Max articles per Wallabag request. Default `30`. |
| `WALLABAG_MAX_PAGES` | Max pages to fetch from Wallabag. Default `5`. |
| `JELU_URL` | Self-hosted Jelu base URL for the Reading page. Unset: the page says reading data is unavailable. Local: `.env.local`. Prod: Coolify env var. Never commit the real hostname. See [Jelu](./jelu.md#settings). |
| `JELU_API_TOKEN` | Jelu API token with only the `reading:read` scope. Local: Proton Pass `personal-website-jelu` field `password`, read only when `JELU_URL` is set. Prod: Coolify env var. See [Jelu](./jelu.md#token). |
| `SEASON_DATE` | `YYYY-MM-DD` the server picks the Seasonal Effect and the Halloween Accent by instead of today. Inlined at build. Set only by e2e and Lighthouse runs (`tests/helpers/e2e-env.ts`) so they don't depend on the date; never set it in production. |
| `WRITING_FIXTURES` | `true` builds the site with the test Posts and Notes in `tests/fixtures/writing` instead of the real ones. Set only by e2e and Lighthouse runs; never set it in production. |
| `ENVIRONMENT` | `development`, `staging`, `production`, or `test`. Controls which `.env.[env]` file varlock loads. |

## Local Dev Setup

```bash
# No .env to copy: varlock reads .env.schema (plus .env.[ENVIRONMENT] when set); secrets resolve from Proton Pass, so its CLI must be signed in
# Override locally in .env.local, e.g. USE_REDIS_CACHE=false to skip Redis
docker compose up -d   # optional: Redis, Spotlight (http://localhost:8969) and Jaeger (http://localhost:16686)
pnpm dev               # http://localhost:5173
```

The dev server and the Docker services listen only on localhost, so other machines on the network can't reach them.
After pulling a change to `docker-compose.yaml`, run `docker compose up -d` again: containers created before it keep
their old network settings.

### Testing from a phone

To open the site on a phone on the same network:

```bash
pnpm preview:phone   # builds, then prints the address to open; Ctrl+C stops it
```

It serves the production build with the e2e tests' content, fake services and fake secrets, so nothing real is on the
network. It listens only on this machine's Wi-Fi or Ethernet address. With several, or to use Tailscale, pass the
address: `pnpm preview:phone 100.x.y.z`. Everyone on that network can open it, so stop it when you're done.

If the phone can't connect, check that a VPN on either device allows local network connections.

For live reload or real content, use `pnpm dev --host` and open the "Network" URL that Vite prints. That puts the dev
server, with the source code and the real configuration behind it, on every network this machine is on, so use it only on
a network you trust. The Docker services stay on localhost: the server still reaches them, but the phone's browser
can't, so its errors don't show up in Spotlight.

## Unit Testing

`pnpm test:unit` automatically sets `ENVIRONMENT=test`, which causes varlock to load `.env.test`.

`.env.test` must exist and contain **fake/safe values** — never real secrets. Required keys:

```
ENVIRONMENT=test
WALLABAG_URL=https://wallabag.test
WALLABAG_CLIENT_ID=test-client-id
WALLABAG_CLIENT_SECRET=test-client-secret
WALLABAG_USERNAME=test-user
WALLABAG_PASSWORD=test-password
REDIS_URI=redis://test-host:6379
USE_REDIS_CACHE=true
PAGE_SIZE=10
```

### Varlock and Vitest Mocking

**`vi.mock('varlock/env')` does NOT work.** Varlock's Vite plugin (`@varlock/vite-integration`)
inlines non-sensitive `ENV.*` values at build/transform time. By the time test code runs,
`ENV.PAGE_SIZE` etc. have already been replaced with literal values from the resolved env cascade.
The mock target (`varlock/env`) no longer matches the transformed code.

**Correct approach:** Always run tests with `ENVIRONMENT=test` (the `pnpm test:unit` script does
this automatically). This tells varlock to load `.env.test`, and the values defined there become
the inlined literals. Do NOT rely on `vi.mock('varlock/env')` to override values — it is dead code.

**Env file precedence** (increasing): `.env.schema` → `.env` → `.env.local` → `.env.test` → `.env.test.local`

If you need a different `ENV` value in a specific test, change the value in `.env.test` or
restructure the code so the dependency is injectable (e.g., pass `pageSize` as a parameter).

## Related

- [Deployment](./deployment.md)
- [Infrastructure](./infrastructure.md)
- [Jelu](./jelu.md)
