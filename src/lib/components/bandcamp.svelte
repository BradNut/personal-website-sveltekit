<script lang="ts">
	import type { Album } from "#lib/types/album.ts";
	import BandcampAlbum from "./bandcamp-album.svelte";

	let { albums }: { albums: Album[] } = $props();
	const displayAlbums = $derived(albums.slice(0, 6));
</script>

<div>
	<h2>Currently listening to:</h2>
	<div class="albumsStyles">
		{#each displayAlbums as album}
			<BandcampAlbum {album} />
		{/each}
	</div>
</div>

<style lang="postcss">
	.albumsStyles {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 1rem;

		:global(.album-artwork) {
			aspect-ratio: auto 230 / 230;
			object-fit: cover;
		}

		@media (max-width: 1000px) {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}

		@media (max-width: 575px) {
			max-height: 500px;
			overflow-x: hidden;
			overflow-y: auto;
			/* The scroll box clips at its padding edge and a shadow adds no scroll room: leave space for the
			   cards' shadows (reaching furthest below) and their hover lift */
			padding: 1.5rem 1.5rem 2.5rem;

			scrollbar-width: thin;
			scrollbar-color: var(--scrollbarThumb) var(--scrollbarTrack);

			&::-webkit-scrollbar {
				width: 12px;
			}

			&::-webkit-scrollbar-track {
				background: var(--scrollbarTrack);
			}

			&::-webkit-scrollbar-thumb {
				background-color: var(--scrollbarThumb);
				border-radius: 6px;
				border: 3px solid var(--scrollbarTrack);
			}

			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
