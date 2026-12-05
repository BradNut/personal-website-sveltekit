<script lang="ts">
	import { NavigationMenu } from "bits-ui";
	import { HEADER_NAV_LINKS, isNavLinkActive } from "#lib/shared/nav-links.ts";
	import { page } from "$app/state";
</script>

<nav aria-label="header navigation">
	<NavigationMenu.Root>
		<NavigationMenu.List>
			{#each HEADER_NAV_LINKS as { label, href, section } (href)}
				{@const active = isNavLinkActive(page.url.pathname, section)}
				<NavigationMenu.Item value={label.toLowerCase()}>
					<NavigationMenu.Link
						{href}
						{active}
						class={active ? "active" : ""}
						data-umami-event="Navigation"
						data-umami-event-page={label}
					>
						{label}
					</NavigationMenu.Link>
				</NavigationMenu.Item>
			{/each}
		</NavigationMenu.List>
	</NavigationMenu.Root>
</nav>

<style lang="postcss">
	nav {
		display: grid;
		justify-content: right;
		align-content: center;

		@media (max-width: 700px) {
			justify-content: center;
		}

		margin: 0.5rem;
		padding: 2rem;

		& :global(ul) {
			list-style: none;
			display: flex;
			flex-wrap: wrap;
			justify-content: center;
			gap: 1rem 25px;
		}

		& :global(li) {
			display: contents;
		}

		& :global(a[data-navigation-menu-link]) {
			position: relative;
			font-size: 2rem;
			text-decoration: none;

			&::after {
				content: '';
				position: absolute;
				width: 100%;
				height: 2px;
				bottom: -5px;
				left: 0;
				background: var(--accentStroke);
				transition: transform 0.3s ease;
				transform: scale(0);
			}

			&:global(.active)::after,
			&:hover::after,
			&:focus-visible::after {
				transform: scale(1);
			}

			&:focus-visible {
				outline: none;
			}
		}
	}
</style>
