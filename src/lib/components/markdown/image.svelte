<script lang="ts">
	import type { Picture } from "@sveltejs/enhanced-img";

	interface Props {
		/** A Picture for photos and screenshots; a URL for an SVG or a remote image. */
		src: Picture | string;
		alt: string;
		title?: string;
	}

	let { src, alt, title }: Props = $props();

	/** The width of the text column (see prose.svelte), or of the page below that. */
	const SIZES = "(min-width: 824px) 700px, 85vw";
</script>

{#if typeof src === "string"}
	<img {src} {alt} {title} loading="lazy" decoding="async" />
{:else}
	<picture>
		{#each Object.entries(src.sources) as [format, srcset] (format)}
			<source {srcset} sizes={SIZES} type="image/{format}" />
		{/each}
		<img src={src.img.src} width={src.img.w} height={src.img.h} {alt} {title} loading="lazy" decoding="async" />
	</picture>
{/if}

<style>
	img {
		height: auto;
		margin-inline: auto;
	}
</style>
