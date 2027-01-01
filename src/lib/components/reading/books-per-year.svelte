<script lang="ts">
	import type { YearCount } from "#lib/types/reading.ts";
	import { bookCountLabel } from "./book-count.ts";

	interface Props {
		years: YearCount[];
	}

	const { years }: Props = $props();
</script>

{#if years.length > 0}
	<section aria-labelledby="books-per-year">
		<h2 id="books-per-year">Books per year</h2>
		<dl>
			{#each years as { year, count } (year)}
				<div>
					<dt>{year}</dt>
					<dd>{bookCountLabel(count)}</dd>
				</div>
			{/each}
		</dl>
	</section>
{/if}

<style lang="postcss">
	dl {
		display: grid;
		grid-template-columns: max-content 1fr;
		gap: 0.75rem 2rem;
		margin: 1.5rem 0 0;
	}

	/* Every year shares the list's columns, so the counts line up */
	div {
		display: grid;
		grid-template-columns: subgrid;
		grid-column: 1 / -1;
	}

	dt {
		color: var(--headingColor);
		font-weight: bold;
	}

	dd {
		margin: 0;
		color: var(--textColor);
	}
</style>
