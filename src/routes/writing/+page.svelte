<script lang="ts">
	import WritingList from "#lib/components/writing/writing-list.svelte";
	import { WRITING_FEED_PATH } from "#lib/constants/writing.ts";
	import type { PageData } from "./$types";

	interface Props {
		data: PageData;
	}

	let { data }: Props = $props();
</script>

<div class="writing">
	<h1>Writing</h1>
	{#if data.posts.length + data.notes.length > 0}
		<WritingList posts={data.posts} notes={data.notes} />
	{:else}
		<p>Nothing is published here yet.</p>
	{/if}
	<!-- Not a page of this app, so the router must leave it to the browser -->
	<p class="feed"><a href={WRITING_FEED_PATH} data-sveltekit-reload>RSS feed</a></p>
</div>

<style>
	.writing {
		width: 80rem;
		max-width: 100%;
	}

	.feed {
		margin-top: 4rem;
	}
</style>
