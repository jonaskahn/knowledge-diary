<script lang="ts">
  import { onMount } from 'svelte';
  import { topicList, loadTopic, type Topic } from '$lib/content';
  import { progress } from '$lib/stores/progress';

  interface Row {
    topic: string;
    topicName: string;
    claim: string;
    ref: string | null;
    kind: string;
  }

  let rows = $state<Row[]>([]);
  let loading = $state(true);

  onMount(() => {
    let cancelled = false;
    (async () => {
      const collected: Row[] = [];
      for (const topic of topicList) {
        const loaded: Topic | undefined = await loadTopic(topic.id);
        if (!loaded) continue;
        for (const entry of loaded.numbers) {
          collected.push({
            topic: topic.id,
            topicName: loaded.name,
            claim: entry.claim,
            ref: entry.ref,
            kind: entry.kind,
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

  const uncited = $derived(rows.filter((row) => !row.ref).length);
</script>

<h1>Numbers sheet</h1>
<p class="lead">
  The figures worth quoting in an interview, each tied to the skill that explains it. Anything without a reference is
  still a claim from the book — treat it as “order of magnitude”, not a guarantee.
</p>

{#if loading}
  <p class="muted">Collecting numbers…</p>
{:else}
  <p class="muted" style="font-size:13px">
    {rows.length} figures · {rows.length - uncited} with a reference · {uncited} still uncited
  </p>
  <div class="tw">
    <table>
      <thead>
        <tr><th>Figure</th><th>Skill</th><th>Reference</th></tr>
      </thead>
      <tbody>
        {#each rows as row (row.topic + row.claim)}
          <tr>
            <td>{row.claim}</td>
            <td><a href="#/skill/{row.topic}">{row.topicName}</a></td>
            <td>
              {#if row.ref}
                <code>{row.ref}</code>
              {:else}
                <span class="chip draft">unverified</span>
              {/if}
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
{/if}

<style>
  a {
    text-decoration-color: var(--line-strong);
  }
  :global(.tw) {
    margin-top: 12px;
  }
</style>
