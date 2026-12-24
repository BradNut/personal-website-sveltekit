<script lang="ts">
	import Badge from "#lib/components/badge.svelte";
	import { WRITING_KIND_LABELS } from "#lib/constants/writing.ts";
	import { writingPiecePath } from "#lib/shared/writing.ts";
	import type { WritingPiece } from "#lib/types/writing.ts";
	import WritingDate from "./writing-date.svelte";

	interface Props {
		pieces: WritingPiece[];
		/** Says whether each piece is a Post or a Note, for lists that mix both. */
		showKind?: boolean;
	}

	let { pieces, showKind = false }: Props = $props();
</script>

<ul>
	{#each pieces as piece (piece.slug)}
		<li>
			<a href={writingPiecePath(piece.slug)}>{piece.title}</a>
			<span class="details">
				{#if piece.draft}<Badge variant="outline">Draft</Badge>{/if}
				{#if showKind}<span>{WRITING_KIND_LABELS[piece.kind]}</span>{/if}
				<WritingDate day={piece.date} />
			</span>
		</li>
	{/each}
</ul>

<style lang="postcss">
	ul {
		list-style: none;
	}

	li {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: space-between;
		gap: 0 2rem;
		padding: 0.75rem 0;

		& + li {
			border-top: 1px solid var(--hairlineColor);
		}
	}

	.details {
		display: flex;
		align-items: baseline;
		gap: 1rem;
		font-size: var(--smallText);
		color: var(--textColor);
	}
</style>
