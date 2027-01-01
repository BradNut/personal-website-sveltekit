<script lang="ts">
	import type { Favorite } from "#lib/types/reading.ts";
	import { bookCountLabel } from "./book-count.ts";
	import BookCover from "./book-cover.svelte";

	interface Props {
		favorites: Favorite[];
	}

	const { favorites }: Props = $props();
</script>

{#if favorites.length > 0}
	<section aria-labelledby="favorites">
		<h2 id="favorites">Favorites</h2>
		<ul>
			{#each favorites as { name, authors, bookCount, cover } (name)}
				<li class="card">
					<BookCover book={{ title: name, cover }} />
					<div>
						<h3>{name}</h3>
						{#if authors.length > 0}
							<p>{authors.join(", ")}</p>
						{/if}
						<p>{bookCountLabel(bookCount)} finished</p>
					</div>
				</li>
			{/each}
		</ul>
	</section>
{/if}

<style lang="postcss">
	ul {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 28rem), 1fr));
		gap: 2rem;
		margin: 1.5rem 0 0;
		padding: 0;
		list-style: none;
	}

	/* The surface comes from the global .card; this is the favorite's own layout */
	li {
		display: grid;
		grid-template-columns: 10rem minmax(0, 1fr);
		align-items: center;
		gap: 1.5rem;
		padding: 1.5rem;
		overflow-wrap: break-word;
	}

	h3 {
		margin: 0 0 0.5rem;
		font-size: var(--bodyTextSize);
		line-height: 1.4;
	}

	p {
		margin: 0;
		color: var(--textColor);
		font-size: var(--smallText);
		line-height: 1.5;
	}
</style>
