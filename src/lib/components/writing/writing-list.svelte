<script lang="ts">
	import Badge from "#lib/components/badge.svelte";
	import { writingPiecePath } from "#lib/shared/writing.ts";
	import type { WritingPiece } from "#lib/types/writing.ts";
	import WritingDate from "./writing-date.svelte";
	import WritingRows from "./writing-rows.svelte";
	import WritingTags from "./writing-tags.svelte";

	interface Props {
		posts: WritingPiece[];
		notes: WritingPiece[];
	}

	let { posts, notes }: Props = $props();
</script>

{#if posts.length > 0}
	<section aria-labelledby="posts">
		<h2 id="posts">Posts</h2>
		<div class="posts">
			{#each posts as post (post.slug)}
				<article class="card">
					<h3><a href={writingPiecePath(post.slug)}>{post.title}</a></h3>
					<p class="details">
						<WritingDate day={post.date} />
						{#if post.draft}<Badge variant="outline">Draft</Badge>{/if}
					</p>
					<p>{post.description}</p>
					<WritingTags tags={post.tags} />
				</article>
			{/each}
		</div>
	</section>
{/if}

{#if notes.length > 0}
	<section aria-labelledby="notes">
		<h2 id="notes">Notes</h2>
		<WritingRows pieces={notes} />
	</section>
{/if}

<style lang="postcss">
	section + section {
		margin-top: 4rem;
	}

	.posts {
		display: grid;
		gap: 2rem;
	}

	article {
		display: grid;
		gap: 1rem;
		padding: 2rem;
	}

	h3 {
		margin: 0;
		line-height: 1.3;
	}

	.details {
		display: flex;
		align-items: baseline;
		gap: 1rem;
		font-size: var(--smallText);
		color: var(--textColor);
	}
</style>
