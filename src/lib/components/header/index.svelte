<script lang="ts">
	import ColorSchemeToggle from "#lib/components/color-scheme-toggle.svelte";
	import Logo from "#lib/components/logo/index.svelte";
	import Nav from "#lib/components/nav/index.svelte";
	import SnowToggle from "#lib/components/snow/snow-toggle.svelte";
	import { MAIN_CONTENT_ID } from "#lib/constants/layout.ts";
	import { page } from "$app/state";
</script>

<header>
	<!-- First in the header so it's the first thing Tab reaches -->
	<a class="skip-link" href="#{MAIN_CONTENT_ID}">Skip to content</a>
	<div class="logo"><Logo /></div>
	<div class="nav"><Nav /></div>
	<!-- Outside the nav: they change the page, they don't go anywhere -->
	<div class="controls">
		{#if page.data.snowSeason}
			<div class="snow"><SnowToggle /></div>
		{/if}
		<div class="color-scheme"><ColorSchemeToggle /></div>
	</div>
</header>

<style lang="postcss">
	header {
		display: grid;
		grid-template-areas: "logo nav controls";
		grid-template-columns: auto 1fr auto;
		/* Columns only: the skip link's row below 1100px must add no space while it's empty */
		column-gap: 2rem;
		align-items: center;
		background: var(--headerBackground);
		box-shadow: var(--level-2);
		padding: 0 var(--containerPadding);
		font-size: 1.6rem;
	}

	/* Up to 1100px the gap between the logo and the nav is too narrow for the focused skip link (with the
	   header controls, it ran out at about 1050px in some browsers), so the link gets its own row */
	@media (max-width: 1100px) {
		header {
			grid-template-areas:
				"skip-link skip-link skip-link"
				"logo nav controls";
		}
	}

	@media (max-width: 1000px) {
		header {
			padding-top: 1.25rem;
		}
	}

	/* Out of the layout and above the page until focused, so it takes no room in the header */
	.skip-link {
		position: absolute;
		top: 0;
		left: 0;
		padding: 0.75rem 1.5rem;
		background: var(--accentFill);
		color: var(--onAccentFill);
		font-weight: 700;
		text-decoration: none;
		transform: translateY(-200%);

		/* Wide headers: the free space at the start of the nav's cell, right after the logo, so nothing moves */
		&:focus-visible {
			position: static;
			grid-area: nav;
			justify-self: start;
			transform: none;
		}

		/* Narrower headers have no gap wide enough, so the link takes its own row and pushes the logo and nav down */
		@media (max-width: 1100px) {
			&:focus-visible {
				grid-area: skip-link;
				justify-self: stretch;
				text-align: center;
				/* Clears the focus ring off the logo below; the phone header has no row gap */
				margin-bottom: 1rem;
			}
		}
	}

	.logo {
		grid-area: logo;
	}

	.nav {
		grid-area: nav;
		justify-self: end;
	}

	.controls {
		grid-area: controls;
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}

	/* Reduced motion never shows the snow, so there's nothing to turn off */
	@media (prefers-reduced-motion: reduce) {
		.snow {
			display: none;
		}
	}

	/* Phones: the logo centered on the top row with the toggle at its far edge, the nav below */
	@media (max-width: 700px) {
		header {
			grid-template-areas:
				"skip-link skip-link skip-link"
				". logo controls"
				"nav nav nav";
			grid-template-columns: 1fr auto 1fr;
			column-gap: 0;
		}

		.nav {
			justify-self: center;
		}

		.controls {
			justify-self: end;
		}
	}
</style>
