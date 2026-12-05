<script lang="ts">
	import "../styles/styles.pcss";
	import { ModeWatcher } from "mode-watcher";
	import { prefersReducedMotion } from "svelte/motion";
	import { MetaTags } from "svelte-meta-tags";
	import { COLOR_SCHEME_STORAGE_KEY } from "#lib/constants/color-scheme.ts";
	import { THEME_COLOR } from "#lib/constants/theme.ts";
	import { shouldAnimateNavigation } from "#lib/util/view-transition.ts";
	import { onNavigate } from "$app/navigation";
	import { page } from "$app/state";
	import Analytics from "../lib/components/analytics/index.svelte";
	import Footer from "../lib/components/footer/index.svelte";
	import Header from "../lib/components/header/index.svelte";
	import PageLoadingIndicator from "../lib/util/page-loading-indicator.svelte";

	interface Props {
		children?: import("svelte").Snippet;
	}

	let { children }: Props = $props();

	onNavigate((navigation) => {
		const context = { supported: Boolean(document.startViewTransition), reducedMotion: prefersReducedMotion.current };
		if (!shouldAnimateNavigation(navigation, context)) return;

		return new Promise((oldStateCaptureResolve) => {
			document.startViewTransition(async () => {
				oldStateCaptureResolve();
				await navigation.complete;
			});
		});
	});

	let metaTags = $derived({
		titleTemplate: "%s | Bradley Shellnut",
		...page.data.metaTagsChild,
	});
</script>

<svelte:head>
	<!-- One per Color Scheme; MetaTags can't type the media attribute. -->
	<meta name="theme-color" content={THEME_COLOR.dark} media="(prefers-color-scheme: dark)" />
	<meta name="theme-color" content={THEME_COLOR.light} media="(prefers-color-scheme: light)" />
</svelte:head>

<!-- Remembers the Color Scheme Choice. The first-paint script (lib/shared/color-scheme-script.ts) replaces its
     head script, which a hash-based CSP can't allow; the toggle sets theme-color for both media tags. -->
<ModeWatcher disableHeadScriptInjection modeStorageKey={COLOR_SCHEME_STORAGE_KEY} darkClassNames={[]} />
<Analytics />

<PageLoadingIndicator />
<MetaTags {...metaTags} />

<a class="skip-link" href="#main-content">Skip to content</a>

<div class="wrapper">
	<Header />
	<main id="main-content" tabindex="-1">
		{@render children?.()}
	</main>
	<Footer />
</div>

<style lang="postcss">
	.wrapper {
		display: grid;
		grid-template-rows: auto 1fr auto;
		min-height: 100vh;
	}

	.skip-link {
		position: absolute;
		top: 1rem;
		left: 1rem;
		z-index: 100;
		padding: 0.75rem 1.5rem;
		background: var(--accentFill);
		color: var(--onAccentFill);
		font-weight: 700;
		text-decoration: none;
		transform: translateY(-200%);

		&:focus-visible {
			transform: none;
		}
	}

	main {
		display: flex;
		flex-direction: column;
		margin: 0 auto;
		padding: 2rem 0rem;
		max-width: 85vw;

		@media (width >= 1600px) {
			max-width: 60vw;
		}

		box-sizing: border-box;

		&:focus {
			outline: none;
		}
	}

	:global(p) {
		word-wrap: normal;
		color: var(--bodyCopyColor);
	}

	:global(li) {
		word-wrap: normal;
		color: var(--bodyCopyColor);
	}
</style>
