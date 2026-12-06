<script lang="ts">
  import NewTabIndicator from "#lib/components/new-tab-indicator.svelte";
  import { NEW_TAB_REL, NEW_TAB_TARGET } from "#lib/shared/new-tab.ts";
  import type { Album } from "#lib/types/album.ts";
  import LazyImage from "./lazy-image.svelte";

  const { album }: { album: Album } = $props();
</script>

<div class="albumStyles card">
  <!-- Hand-written: ExternalLink only takes plain text, not artwork and headings -->
  <a
    class="album-link"
    title={`Link to ${album.title} by ${album.artist}`}
    target={NEW_TAB_TARGET}
    href={album.url}
    rel={NEW_TAB_REL}
  >
    <figure>
      <!-- Decorative: the title and artist below name the link -->
      <LazyImage
        clazz="album-artwork"
        src={album.artwork}
        width={230}
        height={230}
        alt=""
      />
    </figure>
    <h3>
      {album.title.length > 20 ? `${album.title.slice(0, 20)}...` : album.title}
    </h3>
    <h3>{album.artist}<NewTabIndicator /></h3>
  </a>
</div>

<style lang="postcss">
  .albumStyles {
    display: grid;
    justify-content: center;
    text-align: center;
    padding: 1rem;
    transition: transform 0.3s ease;

    /* A grid, so the figure stays a grid item: its auto margins then shrink it to the artwork and center it */
    & .album-link {
      display: grid;
    }

    & figure {
      margin-left: auto;
      margin-right: auto;
      overflow: hidden;
      border-radius: var(--borderRadius);
    }

    & figure :global(.album-artwork) {
      transition: transform 0.3s ease;
    }

    &:hover {
      transform: translateY(-2px);

      & figure :global(.album-artwork) {
        transform: scale(1.05);
      }
    }

    @media (max-width: 550px) {
      align-items: center;
    }
  }
</style>
