<script lang="ts">
  import { route } from '$lib/nav';
  import Icon from './Icon.svelte';

  interface Props {
    onsearch: () => void;
  }
  let { onsearch }: Props = $props();
  const kind = $derived($route.kind);
</script>

<nav class="bnav no-print" aria-label="Main">
  <a href="#/" class:on={['home', 'skill', 'lesson', 'checkpoint'].includes(kind)}><Icon name="path" />Path</a>
  <a href="#/revise" class:on={kind === 'revise'}><Icon name="redo" />Revise</a>
  <a href="#/notes" class:on={kind === 'notes'}><Icon name="note" />Notes</a>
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
