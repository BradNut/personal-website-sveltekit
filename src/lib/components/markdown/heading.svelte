<script lang="ts">
	import type { Snippet } from "svelte";

	interface Props {
		level: number;
		id?: string;
		children: Snippet;
	}

	let { level, id, children }: Props = $props();
</script>

<!-- The whole heading is the link, so its name is the heading's text -->
<svelte:element this={`h${level}`} {id}>
	{#if id}
		<a href="#{id}">{@render children()}</a>
	{:else}
		{@render children()}
	{/if}
</svelte:element>

<style lang="postcss">
	a {
		color: inherit;
		text-decoration: none;

		&:hover {
			color: var(--accentStroke);
			text-decoration: underline;
		}
	}
</style>
