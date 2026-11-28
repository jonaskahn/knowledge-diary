<script lang="ts">
  import { onMount } from 'svelte';
  import { loadTopic, questionIndex, topicList, type Topic } from '$lib/content';
  import QuizDialog from '$lib/ui/QuizDialog.svelte';
  import { progress } from '$lib/stores/progress';

  interface Props {
    id: string;
  }

  let { id }: Props = $props();
  let cards = $state<Topic['quiz']>([]);
  let title = $state('Quiz');
  let loading = $state(true);

  onMount(() => {
    let cancelled = false;
    (async () => {
      if (id === 'missed') {
        const missed = new Set(Object.keys($progress.missed));
        const all: Topic['quiz'] = [];
        for (const topic of topicList) {
          const loaded = await loadTopic(topic.id);
          if (loaded) all.push(...loaded.quiz.filter((card) => missed.has(card.id)));
        }
        if (cancelled) return;
        cards = all;
        title = `Missed cards (${all.length})`;
      } else {
        const loaded = await loadTopic(id);
        if (cancelled) return;
        cards = loaded?.quiz ?? [];
        title = `${loaded?.name ?? id} quiz`;
      }
      loading = false;
    })();
    return () => {
      cancelled = true;
    };
  });

  void questionIndex;
</script>

{#if loading}
  <p class="muted">Loading quiz…</p>
{:else if !cards.length}
  <h1>Nothing to practise</h1>
  <p class="muted">There are no cards here. Missed quiz questions appear on this route once you have answered some.</p>
  <p><a class="btn" href="#/progress">Back to progress</a></p>
{:else}
  <h1>{title}</h1>
  <p class="lead">Number keys choose, Enter checks, Escape closes.</p>
  <div class="row">
    <a class="btn" href="#/progress">Progress</a>
    <a class="btn" href="#/done">Review queue</a>
  </div>
  <QuizDialog {cards} {title} onclose={() => (window.location.hash = '#/progress')} />
{/if}
