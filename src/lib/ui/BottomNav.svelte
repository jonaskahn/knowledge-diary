<script lang="ts">
  import { route } from '$lib/nav';
  import { drawer, openDrawer, closeDrawer, pageScope } from '$lib/stores/ui';
  import Icon from './Icon.svelte';

  interface Props {
    onsearch: () => void;
  }
  let { onsearch }: Props = $props();
  const kind = $derived($route.kind);
  const scope = $derived(pageScope($route));
</script>

<nav class="bnav no-print" aria-label="Main">
  <a href="#/" class:on={['home', 'skill', 'lesson', 'checkpoint'].includes(kind)}><Icon name="path" />Path</a>
  <a href="#/revise" class:on={kind === 'revise'}><Icon name="redo" />Revise</a>
  {#if scope}
    <button type="button" class:on={$drawer.open} onclick={() => ($drawer.open ? closeDrawer() : openDrawer())}>
      <Icon name="note" />Notes
    </button>
  {:else}
    <a href="#/notes" class:on={kind === 'notes'}><Icon name="note" />Notes</a>
  {/if}
  <button type="button" onclick={onsearch}><Icon name="search" />Search</button>
</nav>

<style>
  .bnav {
    display: none;
  }
  @media (max-width: 820px) {
    .bnav {
      display: flex;
      position: fixed;
      left: 12px;
      right: 12px;
      bottom: calc(12px + env(safe-area-inset-bottom));
      z-index: 40;
      background: var(--surface);
      border-radius: 20px;
      justify-content: space-around;
      padding: 8px;
      box-shadow: var(--shadow);
    }
    a,
    button {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 2px;
      font-size: 11px;
      font-weight: 600;
      color: var(--muted);
      padding: 6px 14px;
    }
    .on {
      color: var(--accent);
    }
  }
</style>
