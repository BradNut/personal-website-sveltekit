<script lang="ts">
	import Badge from "#lib/components/badge.svelte";
	import Prose from "#lib/components/prose.svelte";
	import WritingDate from "#lib/components/writing/writing-date.svelte";
	import WritingTags from "#lib/components/writing/writing-tags.svelte";
	import { WRITING_KIND_LABELS, WRITING_KINDS, WRITING_PATH } from "#lib/constants/writing.ts";
	import type { PageData } from "./$types";

	interface Props {
		data: PageData;
	}

	let { data }: Props = $props();
	let piece = $derived(data.piece);
	let Content = $derived(data.Content);
</script>

<article>
	<header>
		<h1>{piece.title}</h1>
		<p class="details">
			<Badge variant="outline">{WRITING_KIND_LABELS[piece.kind]}</Badge>
			{#if piece.draft}<Badge>Draft</Badge>{/if}
			<span>Published <WritingDate day={piece.date} /></span>
			{#if piece.updated}<span>Updated <WritingDate day={piece.updated} /></span>{/if}
		</p>
		<WritingTags tags={piece.tags} />
	</header>
	<div class="text">
		{#if piece.kind === WRITING_KINDS.POST}<div class="reading-progress" aria-hidden="true"></div>{/if}
		<Prose><Content /></Prose>
	</div>
	<p class="back"><a href={WRITING_PATH}>All writing</a></p>
</article>

<style lang="postcss">
	article {
		/* The text column; markdown/image.svelte sizes images by it */
		width: 70rem;
		max-width: 100%;
	}

	header {
		display: grid;
		gap: 1rem;
		margin-bottom: 4rem;
	}

	h1 {
		margin: 0;
		line-height: 1.2;
	}

	.details {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.5rem 1.5rem;
		font-size: var(--smallText);
		color: var(--textColor);
	}

	.back {
		margin-top: 4rem;
	}

	/* How far the reader is through a Post's text. Only browsers with scroll-driven animations show it. It moves only
	   with the reader's own scrolling, so it stays with reduced motion. */
	.reading-progress {
		display: none;
	}

	@supports (animation-timeline: view()) {
		.text {
			view-timeline-name: --text;
		}

		.reading-progress {
			display: block;
			position: fixed;
			/* Flush with the window's edge, so no text shows above it */
			top: 0;
			left: 0;
			width: 100%;
			height: 0.3rem;
			/* Above the seasonal particles (40) */
			z-index: 45;
			background: var(--accentStroke);
			pointer-events: none;
			/* Empty when the page is too short to scroll, which leaves the animation without a timeline */
			transform: scaleX(0);
			transform-origin: left;
			animation-name: reading-progress;
			animation-timing-function: linear;
			animation-fill-mode: both;
			animation-timeline: --text;
			/* From the text's start at the top of the window to its end at the bottom */
			animation-range: exit-crossing 0% entry-crossing 100%;
		}

		/* Makes way for the page loading bar (page-loading-indicator.svelte), which uses the same edge */
		:global(body:has(.progress)) .reading-progress {
			visibility: hidden;
		}
	}

	@keyframes reading-progress {
		from {
			transform: scaleX(0);
		}
		to {
			transform: scaleX(1);
		}
	}
</style>
