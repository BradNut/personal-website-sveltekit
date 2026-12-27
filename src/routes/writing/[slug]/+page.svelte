<script lang="ts">
	import { ArrowUp } from "@lucide/svelte";
	import Badge from "#lib/components/badge.svelte";
	import Prose from "#lib/components/prose.svelte";
	import WritingDate from "#lib/components/writing/writing-date.svelte";
	import WritingTags from "#lib/components/writing/writing-tags.svelte";
	import { MAIN_CONTENT_ID } from "#lib/constants/layout.ts";
	import { WRITING_KIND_LABELS, WRITING_PATH } from "#lib/constants/writing.ts";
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
	<Prose><Content /></Prose>
	<p class="back"><a href={WRITING_PATH}>All writing</a></p>
	<!-- The tabindex makes Safari focus it on click too, which the smooth scrolling below needs -->
	<a class="icon-button back-to-top" href="#{MAIN_CONTENT_ID}" tabindex="0">
		<ArrowUp size={24} role="img" aria-label="Back to top" />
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

	/* Beside the text, level with the article's last line, so it covers neither the text nor the footer */
	.back-to-top {
		/* The minimum of .icon-button in global.pcss */
		--size: 4.4rem;
		/* Grows with the margin, keeping 0.8rem to the window's edge */
		--gap: clamp(0.4rem, 7.5vw - 5.2rem, 2.4rem);
		display: grid;
		width: var(--size);
		margin: calc(-1 * var(--size)) calc(-1 * (var(--size) + var(--gap))) 0 auto;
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
