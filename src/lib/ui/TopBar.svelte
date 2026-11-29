<script lang="ts">
  import { route } from '$lib/nav';
  import { study, setTheme, openQuestions, dueList } from '$lib/stores/study';
  import { drawer, openDrawer, closeDrawer, pageScope } from '$lib/stores/ui';
  import Icon from './Icon.svelte';

  interface Props {
    onsearch: () => void;
    dark: boolean;
  }
  let { onsearch, dark }: Props = $props();

  const due = $derived(dueList($study).length);
  const open = $derived($openQuestions.length);
  const kind = $derived($route.kind);
  const scope = $derived(pageScope($route));
  const toggleNotes = () => ($drawer.open ? closeDrawer() : openDrawer());

  function toggle() {
    setTheme(dark ? 'light' : 'dark');
  }
</script>

<header class="top no-print">
  <div class="in">
    <a class="logo" href="#/"><b></b><span>Knowledge Diary</span></a>
    <nav class="tabs" aria-label="Main">
      <a href="#/" aria-current={['home', 'skill', 'lesson', 'checkpoint'].includes(kind) ? 'page' : undefined}>Path</a>
      <a href="#/revise" aria-current={kind === 'revise' ? 'page' : undefined}>
        Revise{#if due}<span class="dot">{due}</span>{/if}
      </a>
      {#if scope}
        <button type="button" class="tab" aria-pressed={$drawer.open} onclick={toggleNotes} title="Notes on this page">
          <Icon name="note" size={16} />Notes{#if open}<span class="dot">{open}</span>{/if}
        </button>
      {:else}
        <a href="#/notes" aria-current={kind === 'notes' ? 'page' : undefined}>
          Notes{#if open}<span class="dot">{open}</span>{/if}
        </a>
      {/if}
    </nav>
    <button class="search" type="button" onclick={onsearch}>
      <Icon name="search" /><span>Search skills, notes, questions</span><kbd>⌘K</kbd>
    </button>
    <button class="icon-btn" type="button" onclick={toggle} aria-label={dark ? 'Light theme' : 'Dark theme'}>
      <Icon name={dark ? 'sun' : 'moon'} />
    </button>
  </div>
</header>

<style>
  .top {
    position: sticky;
    top: 0;
    z-index: 40;
    background: color-mix(in srgb, var(--bg) 86%, transparent);
    backdrop-filter: blur(12px);
    -webkit-backdrop-filter: blur(12px);
  }
  .in {
    display: flex;
    align-items: center;
    gap: 16px;
    height: var(--top);
    padding: 0 var(--gutter);
    max-width: 1464px;
    margin: 0 auto;
  }
  .logo {
    display: flex;
    align-items: center;
    gap: 10px;
    font: 700 17px var(--display);
    letter-spacing: -0.02em;
  }
  .logo b {
    position: relative;
    width: 20px;
    height: 20px;
    border-radius: 6px;
    background: var(--accent);
  }
  .logo b::before {
    content: '';
    position: absolute;
    left: -6px;
    top: 0;
    width: 2.5px;
    height: 20px;
    border-radius: 2px;
    background: var(--ink);
  }
  .tabs {
    display: flex;
    gap: 2px;
    margin-left: 20px;
  }
  .tabs a,
  .tabs .tab {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 6px 12px;
    border-radius: 999px;
    font-size: 14px;
    font-weight: 500;
    color: var(--muted);
    transition:
      background 0.15s,
      color 0.15s;
  }
  .tabs a:hover,
  .tabs .tab:hover {
    color: var(--ink);
  }
  .tabs a[aria-current='page'],
  .tabs .tab[aria-pressed='true'] {
    background: var(--surface);
    color: var(--ink);
  }
  .dot {
    font-size: 11px;
    font-weight: 700;
    background: var(--accent);
    color: #fff;
    border-radius: 99px;
    padding: 0 6px;
    line-height: 17px;
  }
  .search {
    margin-left: auto;
    display: flex;
    align-items: center;
    gap: 10px;
    background: var(--surface);
    border-radius: 999px;
    padding: 8px 14px;
    width: 320px;
    color: var(--muted);
    font-size: 14px;
    transition: background 0.15s;
  }
  .search:hover {
    background: var(--surface2);
  }
  kbd {
    margin-left: auto;
    font: 12px var(--mono);
    background: var(--surface2);
    padding: 1px 6px;
    border-radius: 5px;
  }
  .icon-btn {
    width: 38px;
    height: 38px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    background: var(--surface);
  }
  .icon-btn:hover {
    background: var(--surface2);
  }
  @media (max-width: 820px) {
    .tabs,
    .search span,
    kbd {
      display: none;
    }
    .search {
      width: 38px;
      height: 38px;
      padding: 0;
      justify-content: center;
    }
  }
</style>
