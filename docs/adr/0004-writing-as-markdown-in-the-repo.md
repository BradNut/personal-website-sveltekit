# ADR-0004: Posts and Notes are Markdown files in this repo, rendered with mdsvex

**Status:** Accepted
**Date:** 2026-12-24

## Context

#157 adds a Writing section for Bradley's own Posts and Notes. The rest of the site's changing content comes from other services (Articles from Wallabag, albums from Bandcamp), so keeping writing in the code repo is the exception. Bradley is the only author and already works in this repo. Notes need to be quick to publish, and some Posts will want live Svelte demos.

## Decision

- **Each piece is a Markdown file in this repo**, published by an ordinary commit and deploy.
- **mdsvex compiles the files**, so a Post can use Svelte components. Notes stay plain Markdown, and Posts use components only when Markdown can't do the job.
- **Mistakes in a piece's fields fail the build**, so they never reach a reader.

## Considered Options

- **A headless CMS.** It would allow writing from a phone and publishing without a deploy. Rejected: it is another service to host, secure and back up, and it needs an API client, caching and handling for outages, all for one author.
- **Markdown in a separate content repo.** Rejected: it needs syncing or webhooks, and this repo's checks wouldn't catch content that breaks the site.
- **Plain Markdown rendered to HTML, without mdsvex.** The files would be fully portable. Rejected: live demos and responsive images would each need a custom extension. It remains the fallback if mdsvex doesn't build with this project's Vite, SvelteKit and async Svelte setup, which #157 checks first.

## Consequences

- Every edit, even a typo fix, needs a deploy.
- Writing has no runtime dependency, so it stays up when Wallabag, Bandcamp or Redis are down.
- The repo is public, so a pushed draft can be read on GitHub even though the site hides it.
- Posts that use components are tied to Svelte. Plain Markdown pieces can move to another system largely unchanged.
