<script lang="ts">
  import { goto } from '$lib/nav';
  import { KIND_LABEL, hrefOf, search } from '$lib/search';
  import type { Hit } from '$lib/search-types';
  import { short } from '$lib/ui/text';

  interface Props {
    onnavigated?: () => void;
    initial?: string;
    big?: boolean;
  }

  let { onnavigated, initial = '', big = false }: Props = $props();

  // `initial` seeds the field; after that the input owns the value, so the
  // one-time read is deliberate.
  // svelte-ignore state_referenced_locally
  let query = $state(initial ?? '');
  let results = $state<{ hit: Hit; score: number }[]>([]);
  let busy = $state(false);
  let timer: ReturnType<typeof setTimeout> | undefined;

  function oninput(value: string) {
    query = value;
    clearTimeout(timer);
    if (value.trim().length < 2) {
      results = [];
      busy = false;
      return;
    }
    busy = true;
    timer = setTimeout(async () => {
      results = await search(value, big ? 60 : 12);
      busy = false;
    }, 90);
  }

  function pick(hash: string) {
    goto(hash);
    onnavigated?.();
  }

  function submit() {
    if (results[0]) pick(hrefOf(results[0].hit));
  }
</script>

<div class="rail-search" class:big>
  <label class="sr-only" for="rail-search">Search the whole book</label>
  <input
    id="rail-search"
    type="search"
    autocomplete="off"
    placeholder="Search questions, terms, tables, drills…"
    value={query}
    oninput={(event) => oninput((event.currentTarget as HTMLInputElement).value)}
    onkeydown={(event) => {
      if (event.key === 'Enter') submit();
    }}
  />
  {#if busy}<span class="busy">searching…</span>{/if}
</div>

{#if results.length}
  <ol class="results">
    {#each results as { hit } (hit.k + hit.id)}
      <li>
        <button type="button" onclick={() => pick(hrefOf(hit))}>
          <span class="kind">{KIND_LABEL[hit.k] ?? hit.k}</span>
          <span class="title">{short(hit.title, big ? 110 : 70)}</span>
          <span class="where">{hit.n}</span>
        </button>
      </li>
    {/each}
  </ol>
{:else if query.trim().length >= 2 && !busy}
  <p class="muted empty">Nothing matches “{query}”.</p>
{/if}

<style>
  .rail-search {
    position: relative;
  }
  .rail-search input {
    width: 100%;
    font: inherit;
    font-size: 14px;
    padding: 8px 11px;
    border-radius: 10px;
    border: 1px solid var(--line-strong);
    background: var(--card);
    color: inherit;
  }
  .rail-search.big input {
    font-size: 17px;
    padding: 12px 14px;
  }
  .busy {
    position: absolute;
    right: 10px;
    top: 9px;
    font-size: 11px;
    color: var(--muted);
  }
  .results {
    list-style: none;
    padding: 0;
    margin: 8px 0 0;
    max-width: none;
  }
  .results button {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 2px 8px;
    text-align: left;
    width: 100%;
    font: inherit;
    font-size: 13px;
    background: transparent;
    border: 0;
    border-radius: 8px;
    padding: 7px 8px;
    color: inherit;
    cursor: pointer;
  }
  .results button:hover {
    background: var(--hover);
  }
  .kind {
    font-size: 10.5px;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--muted);
  }
  .title {
    grid-column: 2;
  }
  .where {
    grid-column: 2;
    font-size: 11.5px;
    color: var(--muted);
  }
  .empty {
    font-size: 13px;
    margin: 8px 0 0;
  }
</style>
