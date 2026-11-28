<script lang="ts">
  import { onMount } from 'svelte';
  import { loadTopic, type Topic } from '$lib/content';
  import { sentenceCase } from '$lib/ui/text';

  interface Props {
    id: string;
  }

  let { id }: Props = $props();
  let topic = $state<Topic | null>(null);
  let loading = $state(true);

  onMount(() => {
    let cancelled = false;
    loadTopic(id).then((loaded) => {
      if (cancelled) return;
      topic = loaded ?? null;
      loading = false;
    });
    return () => {
      cancelled = true;
    };
  });
</script>

{#if loading}
  <p class="muted">Loading…</p>
{:else if !topic}
  <h1>Unknown skill</h1>
  <p><a href="#/">Back to the map</a></p>
{:else}
  <p class="muted"><a href="#/skill/{id}">{topic.name}</a> / comparisons</p>
  <h1>{topic.name}: compare the options</h1>
  <p class="lead">Cover the table, name the options and say what each one costs. Then check.</p>
  {#if !topic.compareTables.length}
    <p class="muted">This skill has no comparison tables.</p>
  {/if}
  {#each topic.compareTables as table, index (index)}
    <h2>{sentenceCase(table.heading || table.caption)}</h2>
    <div class="prose">{@html table.html}</div>
  {/each}
  <p><a class="btn" href="#/skill/{id}">Back to {topic.name}</a></p>
{/if}
