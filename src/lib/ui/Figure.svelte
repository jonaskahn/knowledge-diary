<script lang="ts">
  /** A book figure. Click (or Enter) to open it full size in a modal. */
  import type { Figure } from '$lib/content';
  import Icon from './Icon.svelte';

  interface Props {
    figure: Figure;
    compact?: boolean;
  }
  let { figure, compact = false }: Props = $props();

  let dialog = $state<HTMLDialogElement>();
  const open = () => dialog?.showModal();
  const close = () => dialog?.close();
</script>

<figure class="fig" class:compact>
  <button class="zoom" type="button" onclick={open} aria-label="Open figure full size: {figure.label}">
    <div class="svgw">{@html figure.svg}</div>
    <span class="hint"><Icon name="search" size={14} /> Click to enlarge</span>
  </button>
  {#if figure.caption}<figcaption>{figure.caption}</figcaption>{/if}
</figure>

<dialog bind:this={dialog} class="modal" onclick={(e) => e.target === dialog && close()} aria-label={figure.label}>
  <div class="box">
    <header>
      <span class="eyebrow dim">Figure</span>
      <button class="x" type="button" onclick={close} aria-label="Close"><Icon name="x" /></button>
    </header>
    <div class="svgw big">{@html figure.svg}</div>
    {#if figure.caption}<p class="cap">{figure.caption}</p>{/if}
  </div>
</dialog>

<style>
  .fig {
    margin: 0;
    background: var(--surface);
    border-radius: var(--r-lg);
    padding: 20px;
  }
  .zoom {
    display: block;
    width: 100%;
    position: relative;
    cursor: zoom-in;
    border-radius: var(--r-sm);
    text-align: left;
  }
  .hint {
    position: absolute;
    right: 0;
    bottom: -4px;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 12px;
    font-weight: 600;
    color: var(--muted);
    background: var(--bg);
    padding: 3px 8px;
    border-radius: 999px;
    opacity: 0;
    transition: opacity 0.15s;
  }
  .zoom:hover .hint,
  .zoom:focus-visible .hint,
  .compact .hint {
    opacity: 1;
  }
  figcaption {
    font-size: 14px;
    color: var(--muted);
    margin-top: 14px;
  }
  .compact :global(.svgw svg) {
    min-width: 0;
  }
  .modal {
    border: 0;
    padding: 0;
    background: transparent;
    width: min(1200px, calc(100vw - 24px));
    max-height: calc(100vh - 24px);
    color: var(--ink);
  }
  .modal::backdrop {
    background: rgba(0, 0, 0, 0.55);
    backdrop-filter: blur(3px);
  }
  .box {
    background: var(--surface);
    border-radius: var(--r-lg);
    padding: 18px 24px 24px;
    animation: fade-in 0.2s ease;
  }
  header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 12px;
  }
  .x {
    width: 36px;
    height: 36px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    background: var(--bg);
  }
  .big {
    overflow: auto;
    max-height: calc(100vh - 200px);
  }
  .big :global(svg) {
    min-width: 900px;
  }
  .cap {
    margin: 14px 0 0;
    color: var(--ink2);
  }
</style>
