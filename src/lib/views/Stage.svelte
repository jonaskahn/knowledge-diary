<script lang="ts">
  import { stages, topicList, questionIndex } from '$lib/content';
  import { progress } from '$lib/stores/progress';

  interface Props {
    id: string;
  }

  let { id }: Props = $props();

  const stage = $derived(stages.find((s) => s.id === id));
  const previous = $derived(stage && stage.number > 1 ? stages[stage.number - 2] : undefined);
  const next = $derived(stage ? stages[stage.number] : undefined);

  const topics = $derived(
    stage
      ? (stage.skills.map(([skillId]) => topicList.find((t) => t.id === skillId)).filter(Boolean) as typeof topicList)
      : [],
  );

  const knownByTopic = $derived.by(() => {
    const map = new Map<string, number>();
    for (const q of questionIndex) {
      if (!$progress.known[q.id]) continue;
      map.set(q.topic, (map.get(q.topic) ?? 0) + 1);
    }
    return map;
  });
</script>

{#if !stage}
  <h1>Unknown stage</h1>
  <p><a href="#/">Back to the map</a></p>
{:else}
  <p class="muted"><a href="#/">Platform</a> / {stage.name}</p>
  <h1>{stage.number}. {stage.name}</h1>
  <p class="lead">{stage.job}</p>

  <div class="io" aria-label="Input and output">
    <div>
      <h3>Goes in</h3>
      <p>{stage.input}</p>
    </div>
    <span class="arrow" aria-hidden="true">→</span>
    <div>
      <h3>Comes out</h3>
      <p>{stage.output}</p>
    </div>
  </div>

  <h2>The headphone example</h2>
  <p>{stage.record}</p>

  <h2>What usually breaks</h2>
  <ul>
    {#each stage.breaks as item (item)}
      <li>{item}</li>
    {/each}
  </ul>

  <h2>Say it in one minute</h2>
  <p class="muted">Explain this stage out loud first. Then compare.</p>
  <details class="reveal">
    <summary>Show a model answer</summary>
    <p>{stage.minute}</p>
  </details>

  <h2>Skills in this stage</h2>
  <ul class="rows">
    {#each topics as topic (topic.id)}
      <li>
        <a href="#/skill/{topic.id}">
          <span class="row-name">{topic.name}</span>
          <span class="muted">
            {topic.counts.questions} questions · {topic.counts.tables} tables · {topic.counts.quiz} quiz
          </span>
          <span class="row-count">{knownByTopic.get(topic.id) ?? 0} / {topic.counts.questions}</span>
        </a>
      </li>
    {/each}
  </ul>

  <p class="handoff">{stage.handoff}</p>

  <nav class="stepnav" aria-label="Stage navigation">
    {#if previous}
      <a class="btn" href="#/stage/{previous.id}">← {previous.name}</a>
    {/if}
    <span class="spacer"></span>
    {#if next}
      <a class="btn primary" href="#/stage/{next.id}">{next.name} →</a>
    {/if}
  </nav>
{/if}

<style>
  .io {
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    gap: 12px;
    align-items: center;
    border: 1px solid var(--line);
    background: var(--card);
    border-radius: var(--radius);
    padding: 12px 16px;
    margin: 18px 0 8px;
  }
  .io h3 {
    margin: 0 0 2px;
    font-size: 12px;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--muted);
  }
  .io p {
    margin: 0;
    font-size: 14.5px;
  }
  .arrow {
    color: var(--muted);
    font-size: 18px;
  }
  .reveal {
    border: 1px dashed var(--line-strong);
    border-radius: var(--radius);
    padding: 10px 14px;
    margin: 8px 0;
    max-width: 72ch;
  }
  .reveal summary {
    cursor: pointer;
    color: var(--muted);
  }
  .handoff {
    margin-top: 28px;
    padding-top: 14px;
    border-top: 1px solid var(--line);
    color: var(--muted);
    font-style: italic;
  }
  .rows .row-count {
    font-size: 12.5px;
    color: var(--muted);
    font-variant-numeric: tabular-nums;
  }
  @media (max-width: 640px) {
    .io {
      grid-template-columns: 1fr;
    }
    .arrow {
      display: none;
    }
  }
</style>
