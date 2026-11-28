<script lang="ts">
  import { onMount } from 'svelte';
  import { topicList, loadTopic, type Topic } from '$lib/content';
  import { plain, sentenceCase, short } from '$lib/ui/text';

  interface Row {
    topic: string;
    topicName: string;
    heading: string;
    caption: string;
    html: string;
  }

  let rows = $state<Row[]>([]);
  let loading = $state(true);
  let filter = $state('');

  onMount(() => {
    let cancelled = false;
    (async () => {
      const collected: Row[] = [];
      for (const topic of topicList) {
        const loaded: Topic | undefined = await loadTopic(topic.id);
        if (!loaded) continue;
        for (const table of loaded.compareTables) {
          collected.push({
            topic: topic.id,
            topicName: loaded.name,
            heading: sentenceCase(table.heading || table.caption),
            caption: table.caption,
            html: table.html,
          });
        }
      }
      if (cancelled) return;
      rows = collected;
      loading = false;
    })();
    return () => {
      cancelled = true;
    };
  });

  const shown = $derived(
    filter.trim()
      ? rows.filter((row) =>
          `${row.heading} ${row.caption} ${plain(row.html)}`.toLowerCase().includes(filter.toLowerCase()),
        )
      : rows,
  );
</script>

<h1>Decision index</h1>
<p class="lead">
  Every “when would you choose X over Y” table in the book, in one place. {rows.length} comparisons across
  {topicList.length} skills — the part interviewers actually grill.
</p>

<input
  class="filter"
  type="search"
  placeholder="Filter: cache, partition, replication, saga, index…"
  value={filter}
  oninput={(event) => (filter = (event.currentTarget as HTMLInputElement).value)}
/>

{#if loading}
  <p class="muted">Loading comparisons…</p>
{:else}
  <p class="muted" style="font-size:13px">{shown.length} of {rows.length} comparisons</p>
  {#each shown as row (row.topic + row.heading)}
    <section class="decision">
      <header>
        <a class="chip" href="#/skill/{row.topic}">{row.topicName}</a>
        <h2>{row.heading || short(row.caption, 80)}</h2>
      </header>
      <div class="prose">{@html row.html}</div>
    </section>
  {/each}
  {#if !shown.length}
    <p class="muted">Nothing matches that filter.</p>
  {/if}
{/if}

<style>
  .filter {
    font: inherit;
    font-size: 15px;
    padding: 10px 13px;
    border-radius: 10px;
    border: 1px solid var(--line-strong);
    background: var(--card);
    color: inherit;
    width: min(520px, 100%);
    margin: 6px 0 18px;
  }
  .decision {
    margin: 22px 0;
    padding-bottom: 6px;
    border-bottom: 1px solid var(--line);
  }
  .decision header {
    display: flex;
    gap: 10px;
    align-items: center;
    flex-wrap: wrap;
  }
  .decision h2 {
    margin: 0;
    font-size: 18px;
  }
</style>
