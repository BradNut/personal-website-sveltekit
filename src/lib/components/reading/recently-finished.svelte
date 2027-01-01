<script lang="ts">
	import type { Book } from "#lib/types/reading.ts";
	import BookList from "./book-list.svelte";

	interface Props {
		books: Book[];
	}

	const { books }: Props = $props();
</script>

{#if books.length > 0}
	<section aria-labelledby="recently-finished">
		<h2 id="recently-finished">Recently finished</h2>
		<BookList {books} />
	</section>
{/if}
