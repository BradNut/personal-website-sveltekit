<script lang="ts">
	import { ArrowUp } from "@lucide/svelte";
	import Badge from "#lib/components/badge.svelte";
	import Prose from "#lib/components/prose.svelte";
	import WritingDate from "#lib/components/writing/writing-date.svelte";
	import WritingTags from "#lib/components/writing/writing-tags.svelte";
	import { MAIN_CONTENT_ID } from "#lib/constants/layout.ts";
	import { WRITING_KIND_LABELS, WRITING_KINDS, WRITING_PATH } from "#lib/constants/writing.ts";
	import type { PageData } from "./$types";

	interface Props {
		data: PageData;
	}

	let { data }: Props = $props();
	let piece = $derived(data.piece);
	let Content = $derived(data.Content);

	/**
	 * Once the address ends in the link's hash, SvelteKit handles its clicks: it scrolls to <main>, then focuses it, which
	 * cancels a smooth scroll and, from the footer, stops at the end of <main>. So move focus first, without scrolling.
	 */
	function returnToTop(event: MouseEvent) {
		const opensElsewhere = event.ctrlKey || event.metaKey || event.shiftKey || event.altKey;
		const main = document.getElementById(MAIN_CONTENT_ID);
		if (opensElsewhere || !main || location.hash !== `#${MAIN_CONTENT_ID}`) return;
		event.preventDefault();
		main.focus({ preventScroll: true });
		main.scrollIntoView();
	}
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
	<!-- The tabindex makes Safari focus it on click too, which the smooth scrolling below needs -->
	<a class="icon-button back-to-top" href="#{MAIN_CONTENT_ID}" tabindex="0" onclick={returnToTop}>
		<ArrowUp size={20} aria-hidden="true" />
		<span class="label"><span class="prefix">Back to</span> top</span>
	</a>
</article>

<style lang="postcss">
	article {
		/* The text column; markdown/image.svelte sizes images by it */
		width: 70rem;
		max-width: 100%;
		/* The back-to-top link needs 5.6rem beside the text: its 4.4rem, 0.4rem before it and 0.8rem after. The margin
		   beside <main> (7.5vw, from its 85vw max-width in +layout.svelte) is less on narrow screens, so the text makes room. */
		padding-right: max(0rem, 5.6rem - 7.5vw);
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

	/* Beside the text, level with the article's last line, so it covers neither the text nor the footer. On narrow screens
	   it is a square with "Top" under the arrow. */
	.back-to-top {
		position: relative;
		align-content: center;
		display: grid;
		width: max-content;
		/* Up by its own height, the minimum of .icon-button in global.pcss. The space before it grows with the margin
		   beside <main>, keeping 0.8rem to the window's edge. */
		margin: -4.4rem 0 0 calc(100% + clamp(0.4rem, 7.5vw - 5.2rem, 2.4rem));
		border-color: var(--lineColor);
		background: var(--cardBg);
		box-shadow: var(--level-2);
		font-weight: 600;
		line-height: 1;
		text-decoration: none;

		&:hover {
			border-color: var(--accentStroke);
		}
	}

	.label {
		font-size: 1.2rem;
		text-transform: capitalize;
	}

	/* Still part of the link's name */
	.prefix {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}

	/* Room for all the words beside the text. In em, so it also holds with a larger browser text size. */
	@media (min-width: 68.75em) {
		.back-to-top {
			grid-auto-flow: column;
			gap: 0.6rem;
			padding-inline: 1.2rem;
		}

		.label {
			font-size: 1.5rem;
			text-transform: none;
		}

		.prefix {
			position: static;
			clip-path: none;
		}
	}

	/* Follows the reader once they have scrolled one screen, without JavaScript. Browsers that can't do this keep the
	   link at the end of the article. */
	@supports (animation-timeline: scroll()) {
		.back-to-top {
			position: sticky;
			bottom: max(1.6rem, env(safe-area-inset-bottom));
			visibility: hidden;
			animation: show linear forwards;
			animation-timeline: scroll(root);
			animation-range: 100vh 101vh;
		}
	}

	/* The same at both ends: visible from the range's start on, with no fade */
	@keyframes show {
		from,
		to {
			visibility: visible;
		}
	}

	/* Only while using the link, so the browser's Back and other links still jump. Chromium moves focus to <main> before
	   it scrolls, the others after. global.pcss turns this off for reduced motion. */
	:global(html:has(.back-to-top:focus, main:target:focus .back-to-top)) {
		scroll-behavior: smooth;
	}
</style>
