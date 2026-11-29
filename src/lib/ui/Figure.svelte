<script lang="ts">
  import type { Figure } from '$lib/content';

  interface Props {
    figure: Figure;
    compact?: boolean;
  }
  let { figure, compact = false }: Props = $props();
</script>

<figure class="fig" class:compact>
  <div class="svgw">{@html figure.svg}</div>
  {#if figure.caption}<figcaption>{figure.caption}</figcaption>{/if}
</figure>

<style>
  .fig {
    margin: 0;
    background: var(--surface);
    border-radius: var(--r-lg);
    padding: 20px;
  }
  figcaption {
    font-size: 14px;
    color: var(--muted);
    margin-top: 12px;
  }
  .compact :global(.svgw svg) {
    min-width: 0;
  }
</style>
