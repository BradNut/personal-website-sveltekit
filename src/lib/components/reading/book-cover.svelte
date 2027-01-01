<script lang="ts">
	import { BOOK_COVER_SIZE } from "#lib/constants/reading.ts";
	import type { Book } from "#lib/types/reading.ts";

	interface Props {
		book: Pick<Book, "title" | "cover">;
	}

	const { book }: Props = $props();
</script>

<!-- Decorative either way: the title is always next to the cover -->
{#if book.cover}
	<!-- No attribute spread: with one, Svelte adds inline load handlers, which the CSP blocks -->
	<img
		class="cover"
		src={book.cover}
		alt=""
		width={BOOK_COVER_SIZE.width}
		height={BOOK_COVER_SIZE.height}
		loading="lazy"
		decoding="async"
	/>
{:else}
	<div class="cover placeholder" aria-hidden="true"><span>{book.title}</span></div>
{/if}

<style lang="postcss">
	.cover {
		display: block;
		width: 100%;
		max-width: 15rem;
		height: auto;
		aspect-ratio: 2 / 3;
		border-radius: var(--borderRadius);
		/* Shows the whole cover: audiobook covers are square, and cropping them cuts off the title */
		background: var(--cardBg);
		object-fit: contain;
	}

	.placeholder {
		display: grid;
		place-items: center;
		padding: 1rem;
		border: 1px solid var(--hairlineColor);
		background: var(--cardBg);
		color: var(--textColor);
		font-size: var(--smallText);
		line-height: 1.4;
		text-align: center;

		& span {
			display: -webkit-box;
			max-width: 100%;
			overflow: hidden;
			overflow-wrap: anywhere;
			-webkit-box-orient: vertical;
			-webkit-line-clamp: 8;
			line-clamp: 8;
		}
	}
</style>
