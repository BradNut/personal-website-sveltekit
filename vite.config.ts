import { sentrySvelteKit } from '@sentry/sveltekit/vite';
import adapter from '@sveltejs/adapter-node';
import { enhancedImages } from '@sveltejs/enhanced-img';
import { sveltekit } from '@sveltejs/kit/vite';
import { varlockVitePlugin } from '@varlock/vite-integration';
import { mdsvex } from 'mdsvex';
import { load_math } from 'mdsvex/math';
import { defineConfig } from 'vitest/config';
import { createCspDirectives } from './src/lib/constants/csp-directives.ts';
import { writing } from './src/lib/server/writing/vite-plugin.ts';
import { COLOR_SCHEME_SCRIPT } from './src/lib/shared/color-scheme-script.ts';
import { HALLOWEEN_ACCENT_SCRIPT } from './src/lib/shared/halloween-accent-script.ts';

/** Posts and Notes; e2e and Lighthouse runs swap in fixed ones, which therefore never get into a real build. */
const WRITING_DIRECTORY = process.env.WRITING_FIXTURES === 'true' ? 'tests/fixtures/writing' : 'src/content/writing';

const renderMathML = await load_math();

export default defineConfig(({ command }) => ({
  plugins: [
    sentrySvelteKit({
      telemetry: false,
    }),
    writing({ directory: WRITING_DIRECTORY }),
    mdsvex({
      extensions: ['.md'],
      components: '#lib/components/markdown/elements.ts',
      heading_ids: true,
      // Focusable, so keyboard readers can scroll long lines
      highlight: { on_unknown_language: 'throw', render: { attributes: { tabindex: 0 } } },
      // The same for long formulas, which mdsvex has no option for; prose.svelte styles .math-scroll
      math: (latex, info) => {
        const mathML = renderMathML(latex, info);
        return info.display ? `<div class="math-scroll" tabindex="0">${mathML}</div>` : mathML;
      },
    }),
    enhancedImages(),
    varlockVitePlugin(),
    sveltekit({
      adapter: adapter(),
      compilerOptions: {
        css: 'injected',
        // Lets the async client `handleError` hook be awaited during rendering.
        experimental: { async: true },
      },
      csp: {
        // Hashes, not nonces, so pages can revalidate: see the CSP section of .knowledge-base/runbooks/infrastructure.md
        mode: 'hash',
        // Report-only while the allow-list is proven in production; #129 switches it to `directives`.
        // The varlock plugin has loaded the env into process.env by the time this config is evaluated.
        reportOnly: createCspDirectives({
          umamiUrl: process.env.PUBLIC_UMAMI_URL,
          sentryDsn: process.env.PUBLIC_SENTRY_URL,
          development: command === 'serve',
          inlineScripts: [COLOR_SCHEME_SCRIPT, HALLOWEEN_ACCENT_SCRIPT],
        }),
      },
      inspector: {
        toggleKeyCombo: 'control-alt-shift',
        showToggleButton: 'always',
        toggleButtonPos: 'bottom-right',
      },
    }),
  ],
  test: {
    include: ['src/**/*.{test,spec}.{js,ts}'],
    mockReset: true,
  },
  dev: {
    sourcemap: { css: true },
  },
}));
