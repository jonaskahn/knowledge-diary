<script lang="ts">
  import { onMount } from 'svelte';
  import { loadTopic, questionMeta, questionGroups, stageForTopic, type Topic } from '$lib/content';
  import { progress, mark } from '$lib/stores/progress';
  import { questionHref, skillHref, neighbourQuestion } from '$lib/nav';
  import QuestionCard from '$lib/ui/QuestionCard.svelte';
  import { short } from '$lib/ui/text';

  interface Props {
    id: string;
  }

  let { id }: Props = $props();

  let topic = $state<Topic | null>(null);
  let loading = $state(true);

  const meta = $derived(questionMeta(id));
  const question = $derived(topic?.questions.find((q) => q.id === id));
  const stage = $derived(meta ? stageForTopic(meta.topic) : undefined);
  const siblings = $derived(
    topic && meta ? (questionGroups(topic).find((g) => g.id === meta.group)?.questions ?? []) : [],
  );
  const index = $derived(siblings.findIndex((q) => q.id === id));

  onMount(() => {
    let cancelled = false;
    if (!meta) {
      loading = false;
      return;
    }
    loadTopic(meta.topic).then((loaded) => {
      if (cancelled) return;
      topic = loaded ?? null;
      loading = false;
    });
    return () => {
      cancelled = true;
    };
  });

  function onKey(event: KeyboardEvent) {
    const target = event.target as HTMLElement | null;
    if (target?.closest('input, textarea, select')) return;
    const key = event.key.toLowerCase();
    if (key === 'k') mark(id, 'known');
    else if (key === 'r') mark(id, 'review');
    else if (event.key === 'Escape' && meta) window.location.hash = `#/skill/${meta.topic}/questions`;
  }

  const status = $derived($progress.known[id] ? 'known' : $progress.again[id] ? 'review' : '');
</script>

<svelte:window onkeydown={onKey} />

{#if loading}
  <p class="muted">Loading question…</p>
{:else if !question || !meta || !topic}
  <h1>Unknown question</h1>
  <p><a href="#/">Back to the map</a></p>
{:else}
  <p class="muted">
    <a href="#/">Platform</a>
    {#if stage}
      / <a href="#/stage/{stage.id}">{stage.name}</a>{/if}
    / <a href={skillHref(meta.topic, 'questions')}>{topic.name}</a>
    / {meta.group === 'core' ? 'Core' : meta.group === 'senior' ? 'Senior level' : 'Deep dive'}
    / Q{index + 1}
  </p>

  <div class="row" style="margin-bottom:10px">
    <span class="chip level-{meta.level}">
      {meta.level === 'b' ? 'Beginner' : meta.level === 'i' ? 'Intermediate' : 'Advanced'}
    </span>
    {#if meta.kind}<span class="chip">{meta.kind}</span>{/if}
    {#if status}<span class="chip {status}">{status === 'known' ? 'Known' : 'Review again'}</span>{/if}
  </div>

  <h1 class="q-title">{question.text}</h1>

  <QuestionCard {question} topicName={topic.name} open onmark={(value) => mark(question.id, value)} />

  <div class="row" style="margin-top:16px">
    <button class="btn" type="button" aria-pressed={status === 'known'} onclick={() => mark(id, 'known')}>
      Known <span class="muted">K</span>
    </button>
    <button class="btn" type="button" aria-pressed={status === 'review'} onclick={() => mark(id, 'review')}>
      Review again <span class="muted">R</span>
    </button>
    <span class="spacer"></span>
    {#if index >= 0}
      <span class="muted" style="font-size:12.5px">{index + 1} of {siblings.length} in this group</span>
    {/if}
  </div>

  <h2>Questions in this group</h2>
  <ol class="rows">
    {#each siblings as other (other.id)}
      <li>
        <a href={questionHref(other.id)} aria-current={other.id === id ? 'true' : undefined}>
          <span class="num">{siblings.indexOf(other) + 1}</span>
          <span class="row-name">{short(other.text, 90)}</span>
          {#if $progress.known[other.id]}<span class="chip ok">known</span>{/if}
        </a>
      </li>
    {/each}
  </ol>

  <nav class="stepnav" aria-label="Question navigation">
    {#if neighbourQuestion(id, -1)}
      <a class="btn" href={questionHref(neighbourQuestion(id, -1)!)}>← Previous</a>
    {/if}
    <span class="spacer"></span>
    {#if neighbourQuestion(id, 1)}
      <a class="btn primary" href={questionHref(neighbourQuestion(id, 1)!)}>Next →</a>
    {/if}
  </nav>
{/if}

<style>
  .q-title {
    font-size: clamp(22px, 2.6vw, 30px);
    max-width: 34ch;
  }
</style>
