<script lang="ts">
	import CurrentlyReading from "#lib/components/reading/currently-reading.svelte";
	import type { PageProps } from "./$types";

	const { data }: PageProps = $props();
</script>

<div class="reading">
	<h1>Reading</h1>
	{#if data.reading}
		<CurrentlyReading books={data.reading.currentlyReading} />
	{:else}
		<p>What I'm reading is unavailable right now. Please check back later.</p>
	{/if}
</div>

<style lang="postcss">
	.reading {
		display: grid;
		/* As on the home page: half the section gap, for a line between sections to complete */
		gap: calc(var(--sectionGap) / 2);
		width: 110rem;
		max-width: 100%;
	}
</style>
