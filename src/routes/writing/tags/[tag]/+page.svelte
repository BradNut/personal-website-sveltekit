<script lang="ts">
	import WritingList from "#lib/components/writing/writing-list.svelte";
	import { WRITING_PATH } from "#lib/constants/writing.ts";
	import type { PageData } from "./$types";

	interface Props {
		data: PageData;
	}

	let { data }: Props = $props();
</script>

<div class="writing">
	<h1>Writing about {data.label}</h1>
	<WritingList posts={data.posts} notes={data.notes} />
	<p class="back"><a href={WRITING_PATH}>All writing</a></p>
</div>

<style>
	.writing {
		width: 80rem;
		max-width: 100%;
	}

	.back {
		margin-top: 4rem;
	}
</style>
