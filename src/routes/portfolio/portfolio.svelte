<script lang="ts">
	import type { Snippet } from "svelte";
	import type { Picture } from "vite-imagetools";
	import ExternalLink from "#lib/components/external-link.svelte";
	import type { ProjectLink } from "#lib/types/external-link-type.ts";

	const {
		externalLinks,
		name,
		src,
		alt,
		maxHeight,
		loading = "lazy",
		children,
	}: {
		externalLinks: ProjectLink[];
		name: string;
		src: Picture;
		alt: string;
		/** Tallest the screenshot may render, in CSS pixels. */
		maxHeight: number;
		/** `eager` marks the lead screenshot, which is the page's LCP image, so it is also fetched at high priority. */
		loading?: "lazy" | "eager";
		children?: Snippet;
	} = $props();

	// Cap the width rather than the height: the width and height attributes then still reserve a box in the
	// screenshot's own proportions before it loads, and the box never squashes it.
	const capWidth = $derived(Math.floor((maxHeight * src.img.w) / src.img.h));
	const maxWidth = $derived(`min(100%, ${capWidth}px)`);
	// An upper bound on the rendered width: the cap or main's max-width in routes/+layout.svelte (85vw, then 60vw from
	// 1600px), whichever is smaller. The card's padding makes the real box slightly narrower.
	const sizes = $derived(`(min-width: 1600px) min(${capWidth}px, 60vw), min(${capWidth}px, 85vw)`);
</script>

<div class="portfolio card">
	<div class="portfolio-picture">
		<h2>{name}</h2>
		<enhanced:img {src} style="max-width: {maxWidth}" {sizes} {alt} fetchpriority={loading === "eager" ? "high" : "auto"} {loading} />
		<div class="project-links">
			{#each externalLinks as projectLink}
				<ExternalLink {projectLink} iconSize={20} />
			{/each}
		</div>
	</div>
	<div class="portfolio-details">
		{@render children?.()}
	</div>
</div>

<style lang="postcss">
	:global(.portfolio-picture) {
		border-radius: 8px;
		overflow: hidden;
	}

	:global(.portfolio-picture img) {
		height: auto;
		margin-inline: auto;
	}

	:global(.portfolio-picture h2) {
		margin-bottom: 1rem;
	}

	:global(.portfolio) {
		display: grid;
		grid-template-columns: minmax(200px, 500px) auto;
		margin: 2rem auto;
		gap: 2rem;
		padding: 1.5rem;

		@media (width <= 1200px) {
			grid-template-columns: minmax(200px, 500px);
			place-items: center;
		}
	}

	:global(.portfolio-details) {
		margin: 0;

		@media (max-width: 800px) {
			margin: 0;
		}
	}

	:global(.portfolio-details ul) {
		list-style-type: disc;
		padding-left: 1.5rem;
	}

	.project-links {
		display: flex;
		gap: 1rem;
		margin-top: 1rem;
		flex-wrap: wrap;
	}

	:global(.project-links a) {
		background: var(--overlaySoft);
		border: 1px solid var(--overlayStrong);
		border-radius: 8px;
		padding: 0.75rem 1.25rem;
		font-weight: 500;
		transition: all 0.2s ease;
		display: inline-flex;
		align-items: center;
		gap: 0.75rem;

		&:hover {
			background: var(--overlayStrong);
			border-color: var(--accentStroke);
			transform: translateY(-2px);
			box-shadow: var(--level-hover);
		}

		&:active {
			transform: translateY(0);
		}
	}
</style>
