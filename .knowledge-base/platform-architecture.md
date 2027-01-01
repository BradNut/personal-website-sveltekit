# Platform Architecture

## Data Flow

```
Browser
  └─ SvelteKit SSR (+page.server.ts load)
       ├─ /api/bandcamp/albums  → fetch + htmlparser2/css-select → bandcamp.com → Redis cache
       ├─ articles-api.ts       → Wallabag API (self-hosted) → Redis cache
       └─ jelu-api.ts           → Jelu API (self-hosted, optional) → Redis cache
```

Home `load` starts all three requests together via `Promise.all`. It waits at most 2 seconds for Jelu (`HOME_READING_MAX_WAIT_MS`), then renders without books and sends `no-cache`, while the request carries on and fills the cache. The `/reading` page uses the same summary from `jelu-api.ts` and waits up to 10 seconds.

## Writing

Posts and Notes are Markdown in `src/content/writing/`, compiled by mdsvex. `src/lib/server/writing/vite-plugin.ts` validates them at build time and leaves drafts out, so pages read them without any request to another service. See the [writing guide](../docs/writing.md).

## Server/Client Boundaries

- `src/lib/server/` — server-only: `redis.ts`, `response-cache.ts`, `probe-request.ts`
- `src/lib/services/articles-api.ts`, `src/lib/services/bandcamp-api.ts`, `src/lib/services/jelu-api.ts` — server-only (import `#lib/server/*` and `varlock/env`)
- `src/routes/api/` — server-only API routes
- Rest of `src/lib/` — client or universal

## Caching

Redis key pattern: `personal-website:<prefix>:<key>`

| Prefix | Key | TTL |
|---|---|---|
| `articles` | URLSearchParams string | 43200s (12h) |
| `bandcampAlbums` | `albums` | 43200s (12h) |
| `reading` | `summary-<version>-<hash of the favorites list>` | 43200s (12h) |
| `pageCache` | (reserved) | — |

`USE_REDIS_CACHE` toggles cache. Always `true` in prod.

## OG Images

`/og?header=...&page=...&content=...&signature=...` → satori SVG → resvg PNG. Used in `<meta og:image>` on all pages.

`src/lib/server/og-image-url.ts` signs every URL with `OG_IMAGE_SECRET` (HMAC-SHA256 over the three fields), and `/og` answers 404 without rendering to a request whose signature doesn't match. Pages therefore build their meta tags in server loads.

Each field is cut to its maximum length, and the server keeps the most recently requested images in memory (`src/lib/constants/social-image.ts`).

## Storybook

Stories colocated with components (`src/**/*.stories.svelte`); config in `.storybook/`. `pnpm storybook` → port 6006. Chromatic for visual regression.

## Deployment

Coolify + Railpack (`railpack.json`, Node 24). `pnpm build` → `pnpm start` (`varlock run -- node build/index.js`). Port 3000. See [deployment runbook](./runbooks/deployment.md).
