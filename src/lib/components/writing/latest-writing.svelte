<script lang="ts">
	import { WRITING_PATH } from "#lib/constants/writing.ts";
	import type { WritingPiece } from "#lib/types/writing.ts";
	import WritingRows from "./writing-rows.svelte";

	interface Props {
		pieces: WritingPiece[];
	}

	let { pieces }: Props = $props();
</script>

{#if pieces.length > 0}
	<section class="latest-writing" aria-labelledby="latest-writing">
		<h2 id="latest-writing">Latest writing</h2>
		<WritingRows {pieces} showKind />
		<p><a href={WRITING_PATH}>All writing</a></p>
	</section>
{/if}

<style>
	p {
		margin-top: 1rem;
	}
</style>
