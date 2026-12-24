<script lang="ts">
	import Badge from "#lib/components/badge.svelte";
	import { WRITING_TAGS, type WritingTag } from "#lib/constants/writing.ts";
	import { writingTagPath } from "#lib/shared/writing.ts";

	interface Props {
		tags: WritingTag[];
	}

	let { tags }: Props = $props();
</script>

{#if tags.length > 0}
	<div class="tags">
		<span>Tags:</span>
		{#each tags as tag (tag)}
			<Badge href={writingTagPath(tag)}>{WRITING_TAGS[tag]}</Badge>
		{/each}
	</div>
{/if}

<style lang="postcss">
	.tags {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 1rem;
	}
</style>
