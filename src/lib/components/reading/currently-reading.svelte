<script lang="ts">
	import type { Snippet } from "svelte";
	import type { CurrentlyReadingBook } from "#lib/types/reading.ts";
	import BookList from "./book-list.svelte";

	interface Props {
		books: CurrentlyReadingBook[];
		/** Ends the section, such as a link to more. */
		children?: Snippet;
	}

	const { books, children }: Props = $props();
</script>

{#if books.length > 0}
	<section aria-labelledby="currently-reading">
		<h2 id="currently-reading">Currently reading</h2>
		<BookList {books}>
			{#snippet details(book)}
				{#if book.percentRead !== null}
					<div class="progress">
						<progress max="100" value={book.percentRead} aria-label={`Reading progress for ${book.title}`}></progress>
						<!-- Screen readers get the number from the bar -->
						<span aria-hidden="true">{book.percentRead}%</span>
					</div>
				{/if}
			{/snippet}
		</BookList>
		{@render children?.()}
	</section>
{/if}

<style lang="postcss">
	.progress {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		max-width: 15rem;
		margin-top: 0.75rem;
		color: var(--textColor);
		font-size: var(--smallText);
	}

	progress {
		flex: 1;
		min-width: 0;
		height: 0.8rem;
		appearance: none;
		overflow: hidden;
		border: 1px solid var(--accentStroke);
		border-radius: 0.4rem;
		background: transparent;

		&::-webkit-progress-bar {
			background: transparent;
		}

		&::-webkit-progress-value {
			background: var(--accentStroke);
		}

		&::-moz-progress-bar {
			background: var(--accentStroke);
		}
	}
</style>
