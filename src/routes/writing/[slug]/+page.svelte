<script lang="ts">
	import Badge from "#lib/components/badge.svelte";
	import Prose from "#lib/components/prose.svelte";
	import WritingDate from "#lib/components/writing/writing-date.svelte";
	import WritingTags from "#lib/components/writing/writing-tags.svelte";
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
</style>
