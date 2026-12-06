<script lang="ts">
  import NewTabIndicator from '#lib/components/new-tab-indicator.svelte';
  import { NEW_TAB_REL, NEW_TAB_TARGET } from '#lib/shared/new-tab.ts';
  import { techStack } from '#lib/shared/tech-stack.ts';
</script>

<div class="tech-list">
  {#each techStack as entry (entry.label)}
    <!-- Hand-written: ExternalLink only takes plain text, not this logo-over-label column -->
    <a
      href={entry.href}
      title={entry.label}
      target={NEW_TAB_TARGET}
      rel={NEW_TAB_REL}
      class="tech-list-item"
    >
      <svg
        role="img"
        viewBox="0 0 24 24"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        focusable="false"
      >
        <path fill="currentColor" d={entry.iconPath} />
      </svg>
      <span>{entry.label}<NewTabIndicator /></span>
    </a>
  {/each}
</div>

<style lang="postcss">
  .tech-list {
    display: flex;
    flex-wrap: wrap;
    flex-direction: row;
    place-content: center;
    gap: 2rem;
    margin-top: 2rem;
    font-size: 2rem;

    @media (max-width: 768px) {
      gap: 1.5rem;
      font-size: 1.8rem;
    }

    @media (max-width: 480px) {
      gap: 1rem;
      font-size: 1.5rem;
    }
  }

  .tech-list-item {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.25rem;
    text-decoration: none;

    &:hover {
      color: var(--accentStroke);
    }

    & svg {
      width: 1em;
      height: 1em;
    }
  }
</style>
