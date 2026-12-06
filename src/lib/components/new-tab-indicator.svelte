<script lang="ts">
	import { ArrowUpRight } from "@lucide/svelte";
	import { NEW_TAB_ANNOUNCEMENT } from "#lib/shared/new-tab.ts";

	interface Props {
		/**
		 * Renders the announcement as visually hidden text. Turn it off when the link's
		 * `aria-label` already carries it, since `aria-label` replaces the link's content.
		 */
		announce?: boolean;
	}

	const { announce = true }: Props = $props();
</script>

<span class="new-tab-indicator">
	<ArrowUpRight size="0.8em" strokeWidth={2.5} aria-hidden="true" />
	{#if announce}
		<span class="visually-hidden">{NEW_TAB_ANNOUNCEMENT}</span>
	{/if}
</span>

<style lang="postcss">
	/* Positioned so the hidden announcement is placed and clipped inside the link, even in a scroll box.
	   Otherwise it anchors to the page and can stick out past the footer (the phone album list did). */
	.new-tab-indicator {
		position: relative;
		display: inline-flex;
		align-self: flex-start;
		vertical-align: super;
		line-height: 1;
	}

	.visually-hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		margin: -1px;
		padding: 0;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
		border: 0;
	}
</style>
