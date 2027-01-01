<script lang="ts">
	import type { ReadCount } from "#lib/types/reading.ts";
	import { bookCountLabel } from "./book-count.ts";

	interface Props {
		series: ReadCount[];
		authors: ReadCount[];
	}

	const { series, authors }: Props = $props();

	const rankings = $derived(
		[
			{ id: "most-read-series", heading: "Series", entries: series },
			{ id: "most-read-authors", heading: "Authors", entries: authors },
		].filter(({ entries }) => entries.length > 0),
	);
</script>

{#if rankings.length > 0}
	<section aria-labelledby="most-read">
		<h2 id="most-read">Most read</h2>
		<div class="rankings">
			{#each rankings as { id, heading, entries } (id)}
				<div>
					<h3 {id}>{heading}</h3>
					<ol aria-labelledby={id}>
						{#each entries as { name, bookCount } (name)}
							<li>{name} <span>{bookCountLabel(bookCount)}</span></li>
						{/each}
					</ol>
				</div>
			{/each}
		</div>
	</section>
{/if}

<style lang="postcss">
	.rankings {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 28rem), 1fr));
		gap: 2.5rem 4rem;
		margin-top: 1.5rem;
	}

	h3 {
		margin: 0 0 1rem;
		font-size: var(--bodyTextSize);
		line-height: 1.4;
	}

	/* Real list numbers, so screen readers read each place too */
	ol {
		display: grid;
		gap: 0.75rem;
		margin: 0;
		padding-left: 2.5rem;
		list-style: decimal;
	}

	li {
		color: var(--headingColor);
		line-height: 1.5;
		overflow-wrap: anywhere;
	}

	span {
		margin-left: 0.5rem;
		color: var(--textColor);
		font-size: var(--smallText);
		white-space: nowrap;
	}
</style>
