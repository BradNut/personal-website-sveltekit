<script lang="ts">
	import ColorSchemeToggle from "#lib/components/color-scheme-toggle.svelte";
	import Logo from "#lib/components/logo/index.svelte";
	import Nav from "#lib/components/nav/index.svelte";
</script>

<header>
	<div class="logo"><Logo /></div>
	<div class="nav"><Nav /></div>
	<!-- Outside the nav: it changes the page, it doesn't go anywhere -->
	<div class="color-scheme"><ColorSchemeToggle /></div>
</header>

<style lang="postcss">
	header {
		display: grid;
		grid-template-areas: "logo nav color-scheme";
		grid-template-columns: auto 1fr auto;
		gap: 2rem;
		align-items: center;
		background: var(--headerBackground);
		box-shadow: var(--level-2);
		padding: 0 var(--containerPadding);
		font-size: 1.6rem;
	}

	@media (max-width: 1000px) {
		header {
			padding-top: 1.25rem;
		}
	}

	.logo {
		grid-area: logo;
	}

	.nav {
		grid-area: nav;
		justify-self: end;
	}

	.color-scheme {
		grid-area: color-scheme;
	}

	/* Phones: the logo centered on the top row with the toggle at its far edge, the nav below */
	@media (max-width: 700px) {
		header {
			grid-template-areas:
				". logo color-scheme"
				"nav nav nav";
			grid-template-columns: 1fr auto 1fr;
			gap: 0;
		}

		.nav {
			justify-self: center;
		}

		.color-scheme {
			justify-self: end;
		}
	}
</style>
