# Infrastructure Troubleshooting

## Redis

### Symptoms
- Articles/albums not loading (cache miss + upstream also failing)
- `ECONNREFUSED` or `EHOSTUNREACH` in logs

### Diagnosis
```bash
redis-cli -u $REDIS_URI ping
# Expect: PONG
```

### Fixes
| Problem | Fix |
|---|---|
| Wrong `REDIS_URI` | Update in Coolify env → redeploy |
| Redis container down | Restart Redis in Coolify |
| Network mismatch | Put app and Redis on same Coolify network |
| Disable for debugging | `USE_REDIS_CACHE=false` in env |

Redis key pattern: `personal-website:<prefix>:<key>`. TTL 43200s (12h) for all caches.

---

## Wallabag (Articles)

Self-hosted Wallabag (2.6.x) on Coolify. The base URL is `$WALLABAG_URL`. Locally it comes from Proton Pass (`personal-website-wallabag`, field `url`). In production it comes from the Coolify build-time env var. Never commit the real hostname: this repo is public.

### Symptoms
- `/api/articles` returns empty `[]` or errors
- "Favorite Articles" section blank on home page
- Total is non-zero (e.g. "108 articles, 18 pages") but the article list is empty

### Diagnosis
```bash
# Test auth
TOKEN=$(curl -s -X POST "$WALLABAG_URL/oauth/v2/token" \
  -d "grant_type=password&client_id=...&client_secret=...&username=...&password=..." | jq -r .access_token)
# Expect: a token, not "null"

# Inspect the Tag Slugs Wallabag returns
curl -s -H "Authorization: Bearer $TOKEN" \
  "$WALLABAG_URL/api/entries.json?tags=programming&perPage=5" | jq '._embedded.items[].tags[].slug'
# Compare with the Allowed Tags in src/lib/types/article-tag.ts
```

When reading the page's `__data.json`, remember it is devalue-encoded: object fields are array indices, not values.

### Fixes
| Problem | Fix |
|---|---|
| Expired/wrong credentials | Rotate the API client in the Wallabag instance settings → update Proton Pass and Coolify env |
| `WALLABAG_URL` has a trailing path | Must be the base URL only, e.g. `https://wallabag.example.com` |
| Total is non-zero but the list is empty | The Tag Slug format changed (self-hosted 2.6+ prefixes slugs with `t:`). Slugs are normalized (prefix removed, lowercased) before matching Allowed Tags; check the slugs above and update the normalisation if the format changed again |
| Articles have no Allowed Tag | Tag articles in Wallabag with a tag in `src/lib/types/article-tag.ts` |
| One article is missing | Its URL must be an absolute `http:` or `https:` address; others are left out. Correct the URL in Wallabag |
| Instance down | Check the Wallabag service and its database in Coolify |

Articles are fetched with the `programming` tag and published only if one of their Tag Slugs is an Allowed Tag (`src/lib/types/article-tag.ts`). Matching uses Tag Slugs, never Tag Labels (see `GLOSSARY.md`).

**Cooldown:** after a failed Wallabag request the app skips Wallabag for 5 minutes (in memory) and serves a `no-cache` fallback. After fixing the upstream, restart the app in Coolify or wait out the cooldown before deciding the fix didn't work. Empty article lists are always sent `no-cache` and never written to Redis, so browsers and CDNs pick up the fix right away.

---

## Bandcamp Scraping

### Symptoms
- "Currently Listening" section blank on home page
- `/api/bandcamp/albums` returns `[]`

### Diagnosis
```bash
curl https://bradleyshellnut.com/api/bandcamp/albums
# Expect: JSON array of albums
```

Check `BANDCAMP_USERNAME` is correct (no `@`, just username).

### Fixes
| Problem | Fix |
|---|---|
| Wrong `BANDCAMP_USERNAME` | Verify exact Bandcamp profile URL slug |
| Bandcamp HTML changed | Scrape selectors in `+server.ts` may need updating — inspect `bandcamp.com/<username>` |
| Album links or artwork aren't absolute `http:`/`https:` URLs | Those albums are left out. Inspect the page's `href` and `src` values, then update `src/lib/services/bandcamp-collection.ts` |
| Rate limited by Bandcamp | Response cached 12h — rarely an issue |

**Cooldown:** a scrape gets 10 seconds in total, retries included. After a failed scrape the app skips Bandcamp for 5 minutes (in memory) and serves an empty, `no-cache` collection. After fixing the cause, restart the app in Coolify or wait out the cooldown before deciding the fix didn't work.

Scrape selectors: `src/routes/api/bandcamp/albums/+server.ts`.

---

## Sentry

### Symptoms
- Errors not appearing in Sentry dashboard

### Fixes
- Verify `PUBLIC_SENTRY_URL` (browser) and `SENTRY_BACKEND_URL` (server) both set
- Verify `SENTRY_AUTH_TOKEN` set for source map uploads during build

### What an error report contains

- `src/lib/constants/sentry-data-collection.ts` — `SENTRY_DATA_COLLECTION`, shared by `src/hooks.client.ts`, `src/hooks.server.ts` and `instrument.mjs`. Turns off IP addresses, cookies, headers and bodies, which the SDK collects by default. URL query parameters are still collected.
- `src/lib/shared/error-reporter.ts` — `reportError()` adds the route, status and error ID as extra data, never the request event.
- The privacy page (`src/routes/privacy/+page.svelte`) describes this to visitors; update it with any change here.

### Reportable Error Policy & Backup Crawler Filtering

App-owned policy (primary layer, enforced in code):
- `src/lib/shared/reportable-error.ts` — `isReportableError()`. Only 5xx (or an error object carrying a 5xx `status`) is reportable. All intentional 4xx (Route Misses, validation, etc.) are Expected HTTP Errors and are never sent to Bugsink. Consumed symmetrically by `src/hooks.server.ts` and `src/hooks.client.ts`.
- `src/lib/server/probe-request.ts` — `isProbeRequest()`. Curated denylist (WordPress, sensitive files, CGI, root-level PHP) for known high-signal scanner paths. Matches are short-circuited in `handleProbeRequest` (same file; first in the `sequence(...)` chain in `src/hooks.server.ts`) with a plain generic 404 — no route resolution, no Sentry, no production log. Expand the denylist as new scanner patterns show up in access logs.

Backup layer (Bugsink/Sentry inbound filters): **not available on this stack.** This site runs self-hosted [Bugsink](https://bugsink.com), which is Sentry-SDK-compatible for ingestion but does not implement Sentry SaaS's "Inbound Data Filters" project setting (the `web-crawlers` / `browser-extensions` / `legacy-browser` toggles are implemented in Sentry's closed-source Relay service and have no Bugsink equivalent as of this writing). So there is no dashboard toggle to enable here — the app-owned policy above is the only enforcement layer. If Bugsink adds inbound filtering in the future, revisit this section and enable it as a genuine second layer.

In the meantime, the manual backup is Bugsink's own issue tooling: mute or resolve noisy issues per-project in the Bugsink UI (Issue → Mute/Resolve). This doesn't prevent ingestion, but keeps them out of the active triage view. Prefer adding the underlying path to `PROBE_DENYLIST_*` in `probe-request.ts` over muting recurring scanner noise by hand.

### Verifying suppressed vs. reportable behavior

```bash
# Known Probe Request path -> plain generic 404, no Bugsink event
curl -i https://bradleyshellnut.com/wp-login.php
# Expect: HTTP/1.1 404, body "Not Found", no corresponding issue in Bugsink

# Ordinary Route Miss -> normal site 404 page, no Bugsink event
curl -i https://bradleyshellnut.com/some-typo-page
# Expect: HTTP/1.1 404 with the site's styled not-found page, no corresponding issue in Bugsink

# Genuine unexpected failure -> still reported
# (trigger a real 5xx, e.g. a temporarily broken upstream integration)
# Expect: an issue appears in Bugsink with request/status context and the response includes an errorId
```

If a suppressed path unexpectedly shows up as a Bugsink issue, check `isProbeRequest`/`isReportableError` first before assuming a backup filter is misconfigured — there isn't one to misconfigure.

## Content Security Policy

Pages rendered per request carry `Content-Security-Policy-Report-Only` (report-only until #129 enforces it). The directives live in `src/lib/constants/csp-directives.ts`, which says why each external origin is allowed. The Umami and Bugsink origins come from `PUBLIC_UMAMI_URL` / `PUBLIC_SENTRY_URL` at **build** time, so changing either needs a rebuild.

Browsers POST violations to `/api/csp-report`, which logs one line per violation:

```
[csp] img-src blocked https://f9.bcbits.com/img/a1.jpg on /
```

Anyone can post to the endpoint, so it ignores reports over 16 KB and logs at most 30 violations per minute (per app process). When it drops reports, one line at the end of that minute says how many:

```
[csp] dropped 5 reports over the limit of 30 per minute
```

To allow a new origin, add it to `createCspDirectives` with a comment saying what loads from it, and extend `tests/csp.test.ts` if a page starts loading it. Never put a secret or the Wallabag hostname in the directives: the policy is sent to every browser.

Every page carries the policy, so **don't prerender pages**: adapter-node serves prerendered pages as static files, which never get the header (or the [security headers](#security-headers)). The policy uses `csp.mode: 'hash'` rather than nonces, so a page renders identically on every request and its etag can revalidate. The one inline script of our own, the color scheme first-paint script (`src/lib/shared/color-scheme-script.ts`), is allowed by its SHA-256 hash: `vite.config.ts` passes it to `createCspDirectives({ inlineScripts })` and `hooks.server.ts` inserts the same string, so editing the script needs no manual policy change ([ADR-0003](../../docs/adr/0003-color-scheme-choice-via-mode-watcher.md)). One exception remains: Bits UI 2.21 numbers the NavigationMenu list wrapper with a process-wide counter (`id="bits-<n>"`), so pages with the nav don't get 304s until Bits UI uses `$props.id()` there ([huntabyte/bits-ui#2311](https://github.com/huntabyte/bits-ui/issues/2311)).

## Security Headers

`handleSecurityHeaders` (`src/lib/server/security-headers.ts`) runs first in the `handle` sequence, so every response gets these headers from the app itself, whatever the reverse proxy does: pages, API routes, `/og` images, error pages and Probe Request 404s. The names and values live in `src/lib/constants/security-headers.ts`.

- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy`, denying features the site never uses (camera, microphone, geolocation, payment and so on)
- `Strict-Transport-Security: max-age=31536000`, this host only (no `includeSubDomains`/`preload`). Sent **only when `event.url` is https**, and removed otherwise. adapter-node takes the scheme from `ORIGIN` ([deployment](./deployment.md#request-origin)), so a local `ORIGIN=http://localhost:3000` gets no HSTS.

A response with immutable headers (passed straight through from `fetch`) is copied so it can carry them too.

Outside `handle`, and so without these headers: files adapter-node serves directly (`static/` and the `/_app/immutable/` JS and CSS chunks), and SvelteKit's fallback 500 page if a hook itself throws. Add the headers at the proxy if those need them too.

After a deploy, check with:

```bash
curl -sI https://bradleyshellnut.com/ | grep -iE 'strict-transport|nosniff|referrer-policy|permissions-policy'
```

## Related

- [Environment Configuration](./environment-config.md)
- [Deployment](./deployment.md)
- [Jelu](./jelu.md)

---

## Redis Service

`src/lib/server/redis.ts`. Import: `import { redisService, REDIS_PREFIXES } from '#lib/server/redis.ts'`.

Key pattern: `personal-website:<prefix>:<key>`. Namespace isolates from other projects on shared Redis.

### Prefixes

```typescript
REDIS_PREFIXES.ARTICLES        // articles — query param strings, TTL 12h
REDIS_PREFIXES.BANDCAMP_ALBUMS // bandcampAlbums — key 'albums', TTL 12h
REDIS_PREFIXES.READING         // reading — one reading summary, TTL 12h
REDIS_PREFIXES.PAGE_CACHE      // pageCache — reserved, not yet used
```

### API

```typescript
await redisService.get({ prefix, key })               // → string | null
await redisService.set({ prefix, key, value })
await redisService.setWithExpiry({ prefix, key, value, expiry }) // expiry in seconds
await redisService.delete({ prefix, key })
await redisService.ttl({ prefix, key })               // → remaining seconds
await redisService.scan({ prefix, pattern })          // → string[] (keys without prefix)
```

Graceful degradation: all ops no-op if `USE_REDIS_CACHE !== 'true'` or Redis is unreachable.

### Response cache

External data services (`articles-api.ts`, `bandcamp-api.ts`, `jelu-api.ts`) cache through `src/lib/server/response-cache.ts`, not `redisService` directly:

```typescript
const cache = createResponseCache<Payload>({ prefix: REDIS_PREFIXES.X, ttlSeconds: 43200 });
await cache.read(key)          // → { value, cacheControl } | null (miss, disabled, unreachable, or unreadable entry)
await cache.write(key, value)  // JSON with the cache TTL as expiry
cache.freshCacheControl        // `max-age=<ttlSeconds>`
```

On a miss, each service calls its source through `createSharedRequest` (`src/lib/server/shared-request.ts`): overlapping requests share one call, and a failure starts the 5-minute cooldown.

A hit sends `max-age=<remaining TTL>`. If the TTL is 0 or negative (expired, no expiry, lookup failed), it sends `no-cache`, never a zero or negative `max-age`.

That header is for pages only. Page data (`__data.json`) is always sent with `private, no-store` (`src/lib/server/page-data-cache.ts`), because data kept by a browser can outlive the release whose code understands it.
