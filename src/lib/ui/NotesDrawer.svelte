<script lang="ts">
  /** Right-hand sidebar: every note and question of the current page. */
  import { route } from '$lib/nav';
  import { drawer, closeDrawer, pageScope } from '$lib/stores/ui';
  import { study, notesFor } from '$lib/stores/study';
  import NotePanel from './NotePanel.svelte';
  import Icon from './Icon.svelte';

  const scope = $derived(pageScope($route));
  const count = $derived(scope ? notesFor(scope.ref, $study).length : 0);
  let compose = $state($drawer.compose);

  // take a compose request from the store (e.g. from a text selection)
  $effect(() => {
    if ($drawer.compose) compose = $drawer.compose;
  });
  // keep the store in sync when the panel finishes or cancels
  $effect(() => {
    if (!compose && $drawer.compose) drawer.update((d) => ({ ...d, compose: null }));
  });
  // the drawer belongs to a page: close it when the page has no notes scope
  $effect(() => {
    if (!scope && $drawer.open) closeDrawer();
  });

  function onkey(e: KeyboardEvent) {
    if (e.key === 'Escape' && $drawer.open && !compose) closeDrawer();
  }
</script>

<svelte:window onkeydown={onkey} />

{#if $drawer.open && scope}
  <button class="scrim" type="button" aria-label="Close notes" onclick={closeDrawer}></button>
  <aside class="drawer no-print" aria-label="Notes on this page">
    <header>
      <div>
        <div class="eyebrow">Notes on this page · {count}</div>
        <h2>{scope.where}</h2>
      </div>
      <button class="icon-btn" type="button" onclick={closeDrawer} aria-label="Close"><Icon name="x" /></button>
    </header>
    <p class="tip muted">
      Select any text on the page to add a note or ask a question. Click a note to jump to its text.
    </p>
    <div class="list">
      <NotePanel ref={scope.ref} where={scope.where} topic={scope.topic} bind:compose />
    </div>
    <a class="all" href="#/notes" onclick={closeDrawer}>All notes <Icon name="arrow" size={14} /></a>
  </aside>
{/if}

<style>
  .scrim {
    position: fixed;
    inset: 0;
    z-index: 50;
    background: rgba(0, 0, 0, 0.18);
    animation: fade 0.2s ease;
  }
  .drawer {
    position: fixed;
    top: 0;
    right: 0;
    bottom: 0;
    z-index: 51;
    width: min(420px, 100vw);
    background: var(--bg);
    box-shadow: var(--shadow);
    display: flex;
    flex-direction: column;
    padding: 20px 20px 16px;
    animation: slide 0.22s ease;
  }
  header {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    align-items: flex-start;
  }
  h2 {
    font-size: 18px;
    margin-top: 4px;
  }
  .icon-btn {
    width: 36px;
    height: 36px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    background: var(--surface);
    flex: none;
  }
  .tip {
    font-size: 13px;
    margin: 10px 0 14px;
  }
  .list {
    flex: 1;
    overflow-y: auto;
    margin: 0 -4px;
    padding: 0 4px;
  }
  .all {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 14px;
    font-weight: 600;
    margin-top: 12px;
  }
  .all:hover {
    color: var(--accent);
  }
  @keyframes slide {
    from {
      transform: translateX(24px);
      opacity: 0;
    }
  }
  @keyframes fade {
    from {
      opacity: 0;
    }
  }
</style>
