<script lang="ts">
  import { questionIndex, stages, topicList, walk } from '$lib/content';
  import { progress } from '$lib/stores/progress';
  import { route } from '$lib/nav';
  import SearchBox from '$lib/ui/SearchBox.svelte';

  interface Props {
    open: boolean;
    onclose: () => void;
  }

  let { open, onclose }: Props = $props();

  const byTopic = $derived.by(() => {
    const map = new Map<string, { known: number; total: number }>();
    for (const q of questionIndex) {
      const entry = map.get(q.topic) ?? { known: 0, total: 0 };
      entry.total += 1;
      if ($progress.known[q.id]) entry.known += 1;
      map.set(q.topic, entry);
    }
    return map;
  });

  const current = $derived($route);
</script>

<nav id="side" class:open aria-label="Contents">
  <SearchBox onnavigated={onclose} />

  <p class="rail-group">Platform</p>
  <ol class="rail">
    <li><a href="#/" aria-current={current.kind === 'overview' ? 'page' : undefined}>Overview</a></li>
    <li><a href="#/path" aria-current={current.kind === 'path' ? 'page' : undefined}>Learning path</a></li>
    <li><a href="#/decisions" aria-current={current.kind === 'decisions' ? 'page' : undefined}>Decision index</a></li>
    <li><a href="#/numbers" aria-current={current.kind === 'numbers' ? 'page' : undefined}>Numbers sheet</a></li>
  </ol>

  {#each stages as stage (stage.id)}
    <p class="rail-group">{stage.number}. {stage.name}</p>
    <ol class="rail">
      <li>
        <a
          href="#/stage/{stage.id}"
          aria-current={current.kind === 'stage' && current.id === stage.id ? 'page' : undefined}
        >
          Stage overview
        </a>
      </li>
      {#each stage.skills as [id] (id)}
        {@const topic = topicList.find((t) => t.id === id)}
        {@const stats = byTopic.get(id)}
        {#if topic}
          <li>
            <a href="#/skill/{id}" aria-current={current.kind === 'skill' && current.id === id ? 'page' : undefined}>
              {topic.name}
              {#if stats && stats.total > 0}
                <span class="dot">{stats.known}/{stats.total}</span>
              {/if}
            </a>
          </li>
        {/if}
      {/each}
    </ol>
  {/each}

  <p class="rail-group">You</p>
  <ol class="rail">
    <li><a href="#/progress" aria-current={current.kind === 'progress' ? 'page' : undefined}>Progress</a></li>
    <li><a href="#/session" aria-current={current.kind === 'session' ? 'page' : undefined}>Study session</a></li>
    <li><a href="#/done" aria-current={current.kind === 'done' ? 'page' : undefined}>Review queue</a></li>
  </ol>
</nav>

<style>
  #side {
    display: block;
  }
  @media (max-width: 960px) {
    #side {
      display: none;
    }
    #side.open {
      display: block;
    }
  }
</style>
