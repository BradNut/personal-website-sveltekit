<script lang="ts">
	import BooksPerYear from "#lib/components/reading/books-per-year.svelte";
	import CurrentlyReading from "#lib/components/reading/currently-reading.svelte";
	import Favorites from "#lib/components/reading/favorites.svelte";
	import MostRead from "#lib/components/reading/most-read.svelte";
	import RecentlyFinished from "#lib/components/reading/recently-finished.svelte";
	import type { PageProps } from "./$types";

	const { data }: PageProps = $props();
	const isEmpty = $derived(data.reading !== null && Object.values(data.reading).every((section) => section.length === 0));
</script>

<div class="reading">
	<h1>Reading</h1>
	{#if !data.reading}
		<p>What I'm reading is unavailable right now. Please check back later.</p>
	{:else if isEmpty}
		<p>No books to show yet. Please check back later.</p>
	{:else}
		<!-- Each section renders nothing when it is empty -->
		<CurrentlyReading books={data.reading.currentlyReading} />
		<RecentlyFinished books={data.reading.recentlyFinished} />
		<Favorites favorites={data.reading.favorites} />
		<MostRead series={data.reading.mostReadSeries} authors={data.reading.mostReadAuthors} />
		<BooksPerYear years={data.reading.booksPerYear} />
	{/if}
</div>

<style lang="postcss">
	.reading {
		display: grid;
		/* Lets a wide row of books scroll inside the page instead of widening it */
		grid-template-columns: minmax(0, 1fr);
		/* As on the home page: half the section gap on each side of the line between two sections */
		gap: calc(var(--sectionGap) / 2);
		width: 110rem;
		max-width: 100%;

		/* Drawn by the later section of each pair, not by an <hr>, so any section can be missing without a stray line */
		& > :global(section + section) {
			padding-top: calc(var(--sectionGap) / 2);
			border-top: 1px solid var(--hairlineColor);
		}
	}
</style>
