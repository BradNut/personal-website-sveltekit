# App Overview

Personal website. SvelteKit 3, Svelte 5, TypeScript strict, Bits UI. PostCSS + scoped component styles. Node adapter. Coolify + Railpack. Vitest + Playwright + Storybook. Biome.

## Pages

| Route | Description |
|---|---|
| `/` | Home — latest writing, currently listening albums, up to three books in progress + favorite articles preview |
| `/about` | Bio, tech stack, courses |
| `/articles` | Paginated articles list from Wallabag |
| `/articles/[page]` | Paginated articles page |
| `/writing` | Bradley's own Posts and Notes |
| `/writing/[slug]` | One Post or Note |
| `/writing/tags/[tag]` | Pieces with a Writing Tag |
| `/writing/rss.xml` | RSS feed of every published piece |
| `/reading` | Books in progress, the last three finished, favorite Series and Universes, the most-read Series and authors, and the number finished per year, from Jelu |
| `/portfolio` | Projects showcase |
| `/uses` | Hardware, dev tools, privacy tools |
| `/privacy` | Privacy policy |
| `/og` | OG image generation endpoint (satori + resvg) |
| `/sitemap.xml` | Auto-generated sitemap |

## API Routes

| Route | Description |
|---|---|
| `/api/articles` | Fetches articles from Wallabag with Redis cache |
| `/api/bandcamp/albums` | Scrapes Bandcamp collection with Redis cache |
| `/api/books/covers/[file]` | Serves book covers from Jelu, so its address stays private |

## External Services

- **Wallabag** (self-hosted) — reads tagged articles for the Favorite Articles section
- **Bandcamp** — scrapes user collection for Currently Listening section
- **Jelu** (self-hosted, optional) — reads books for the Reading page and the home page's Currently Reading ([runbook](runbooks/jelu.md))
- **Redis** — caching layer for Wallabag, Bandcamp and Jelu responses (always on in prod)
- **Sentry** — error tracking (browser + node)
- **Umami** — privacy-friendly analytics
