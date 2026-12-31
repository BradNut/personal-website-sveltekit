<script lang="ts">
	import ContactHub from "#lib/components/contact-hub.svelte";
	import { ARTICLES_NAV_LINK, isNavLinkActive, READING_NAV_LINK, WRITING_NAV_LINK } from "#lib/shared/nav-links.ts";
	import { page } from "$app/state";

	const userNames = {
		github: "BradNut",
		linkedIn: "bradley-shellnut",
		email: "website[at]bradleyshellnut.com",
	};
</script>

<footer>
	<ContactHub showGithub showLinkedIn showEmail justify {userNames} />
	<nav class="footer-list" aria-label="footer navigation">
		<a
			class={{ active: page.url.pathname === "/" }}
			href="/"
			data-umami-event="Footer Navigation"
			data-umami-event-page="Home">Home</a
		>
		<a
			class={{ active: page.url.pathname === "/about" }}
			href="/about"
			data-umami-event="Footer Navigation"
			data-umami-event-page="About">About</a
		>
		<a
			class={{ active: page.url.pathname === "/portfolio" }}
			href="/portfolio"
			data-umami-event="Footer Navigation"
			data-umami-event-page="Portfolio">Portfolio</a
		>
		<a
			class={{ active: page.url.pathname === "/uses" }}
			href="/uses"
			data-umami-event="Footer Navigation"
			data-umami-event-page="Uses">Uses</a
		>
		<a
			class={{ active: page.url.pathname === "/privacy" }}
			href="/privacy"
			data-umami-event="Footer Navigation"
			data-umami-event-page="Privacy">Privacy</a
		>
		<a
			class={{ active: isNavLinkActive(page.url.pathname, WRITING_NAV_LINK.section) }}
			href={WRITING_NAV_LINK.href}
			data-umami-event="Footer Navigation"
			data-umami-event-page={WRITING_NAV_LINK.label}>{WRITING_NAV_LINK.label}</a
		>
		<a
			class={{ active: isNavLinkActive(page.url.pathname, ARTICLES_NAV_LINK.section) }}
			href={ARTICLES_NAV_LINK.href}
			data-umami-event="Footer Navigation"
			data-umami-event-page="Favorite Articles">Favorite Articles</a
		>
		<a
			class={{ active: isNavLinkActive(page.url.pathname, READING_NAV_LINK.section) }}
			href={READING_NAV_LINK.href}
			data-umami-event="Footer Navigation"
			data-umami-event-page={READING_NAV_LINK.label}>{READING_NAV_LINK.label}</a
		>
	</nav>
	<p>
		Bradley Shellnut &copy; 2012 - {new Date().getFullYear()}
	</p>
</footer>

<style lang="postcss">
	footer {
		display: grid;
		gap: 2rem;
		grid-template-rows: repeat(3, 1fr);
		background: var(--footerBackground);
		place-content: center;
		place-items: center;
		margin-top: 5rem;
		padding: 2rem;

		@media (max-width: 800px) {
			margin-top: 2rem;
		}
	}

	p {
		margin: 0;
		padding: 0.2rem;
		font-weight: 600;
		text-align: center;
		color: var(--bodyCopyColor);
	}

	.footer-list {
		display: flex;
		flex-wrap: wrap;
		flex-direction: row;
		justify-content: space-evenly;
		gap: 1rem;
	}

	a {
		margin: 1rem;
		line-height: 1rem;
		transition: color 0.2s ease;

		&:hover {
			color: var(--accentStroke);
		}
	}
</style>
