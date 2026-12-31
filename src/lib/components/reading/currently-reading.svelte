<script lang="ts">
	import type { Snippet } from "svelte";
	import NewTabIndicator from "#lib/components/new-tab-indicator.svelte";
	import { NEW_TAB_REL, NEW_TAB_TARGET } from "#lib/shared/new-tab.ts";
	import type { BookSeries, CurrentlyReadingBook } from "#lib/types/reading.ts";
	import BookCover from "./book-cover.svelte";

	interface Props {
		books: CurrentlyReadingBook[];
		/** Ends the section, such as a link to more. */
		children?: Snippet;
	}

	const { books, children }: Props = $props();

	const seriesLabel = ({ name, number }: BookSeries) => (number === null ? name : `${name} #${number}`);
</script>

{#if books.length > 0}
	<section aria-labelledby="currently-reading">
		<h2 id="currently-reading">Currently reading</h2>
		<ul>
			{#each books as book (book.id)}
				<li>
					{#if book.url}
						<!-- Hand-written: ExternalLink only takes plain text, not a cover and a heading -->
						<a
							href={book.url}
							target={NEW_TAB_TARGET}
							rel={NEW_TAB_REL}
							data-umami-event="External Link Click"
							data-umami-event-url={book.url}
						>
							<BookCover {book} />
							<h3>{book.title}<NewTabIndicator /></h3>
						</a>
					{:else}
						<BookCover {book} />
						<h3>{book.title}</h3>
					{/if}
					{#if book.authors.length > 0}
						<p>{book.authors.join(", ")}</p>
					{/if}
					{#if book.series.length > 0}
						<p>{book.series.map(seriesLabel).join(", ")}</p>
					{/if}
					{#if book.percentRead !== null}
						<div class="progress">
							<progress max="100" value={book.percentRead} aria-label={`Reading progress for ${book.title}`}></progress>
							<!-- Screen readers get the number from the bar -->
							<span aria-hidden="true">{book.percentRead}%</span>
						</div>
					{/if}
				</li>
			{/each}
		</ul>
		{@render children?.()}
	</section>
{/if}

<style lang="postcss">
	ul {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(14rem, 1fr));
		gap: 3rem 2rem;
		margin: 1.5rem 0 0;
		padding: 0;
		list-style: none;
	}

	li {
		max-width: 20rem;
		overflow-wrap: break-word;
	}

	a {
		display: block;
		text-decoration: none;

		&:hover h3 {
			color: var(--accentStroke);
		}
	}

	h3 {
		margin: 1rem 0 0.5rem;
		font-size: var(--bodyTextSize);
		line-height: 1.4;
		transition: color 0.2s ease;

		/* Raised by default, which would push the title's last line down */
		& :global(.new-tab-indicator) {
			vertical-align: top;
		}
	}

	p {
		margin: 0;
		color: var(--textColor);
		font-size: var(--smallText);
		line-height: 1.5;
	}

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
