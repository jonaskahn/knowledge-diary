<script lang="ts">
  import { hrefOf, search, KIND_LABEL } from '$lib/search';

  interface Props {
    query: string;
  }
  let { query }: Props = $props();
  // svelte-ignore state_referenced_locally
  let q = $state(query);
  let results = $state<{ href: string; title: string; kind: string; sub: string }[]>([]);

  $effect(() => {
    const value = q;
    if (value.trim().length < 2) {
      results = [];
      return;
    }
    const t = setTimeout(async () => {
      results = (await search(value, 60)).map(({ hit }) => ({
        href: hrefOf(hit),
        title: hit.title,
        kind: KIND_LABEL[hit.k] ?? hit.k,
        sub: hit.n,
      }));
    }, 100);
    return () => clearTimeout(t);
  });
</script>

<div class="page search">
  <div class="page-head"><h1>Search</h1></div>
  <input type="search" bind:value={q} placeholder="Search the whole book" aria-label="Search" />
  <ul>
    {#each results as r, i (r.href + i)}
      <li><a href={r.href}><span class="k">{r.kind}</span><span><b>{r.title}</b><small>{r.sub}</small></span></a></li>
    {/each}
  </ul>
</div>

<style>
  .search {
    max-width: 860px;
  }
  input {
    margin: 20px 0;
    font-size: 18px;
  }
  ul {
    list-style: none;
    padding: 0;
  }
  a {
    display: grid;
    grid-template-columns: 110px 1fr;
    gap: 12px;
    padding: 12px;
    border-radius: var(--r-sm);
  }
  a:hover {
    background: var(--surface);
  }
  .k {
    font-size: 12px;
    font-weight: 600;
    color: var(--accent);
  }
  small {
    display: block;
    color: var(--muted);
  }
</style>
