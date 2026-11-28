<script lang="ts">
  import { onMount } from 'svelte';
  import { questionIndex, topicList, loadTopic } from '$lib/content';
  import { progress, mark } from '$lib/stores/progress';
  import { questionHref, skillHref } from '$lib/nav';
  import { short } from '$lib/ui/text';

  let quizMeta = $state<{ id: string; topic: string; question: string; why: string }[]>([]);

  onMount(() => {
    (async () => {
      const collected: { id: string; topic: string; question: string; why: string }[] = [];
      for (const topic of topicList) {
        const loaded = await loadTopic(topic.id);
        if (!loaded) continue;
        for (const card of loaded.quiz)
          collected.push({ id: card.id, topic: topic.id, question: card.question, why: card.why });
      }
      quizMeta = collected;
    })();
  });

  const review = $derived(questionIndex.filter((q) => $progress.again[q.id]));
  const known = $derived(questionIndex.filter((q) => $progress.known[q.id]));
  const missed = $derived(quizMeta.filter((card) => $progress.missed[card.id]));

  const byTopic = $derived.by(() => {
    const map = new Map<string, { label: string; review: number; known: number }>();
    for (const topic of topicList) map.set(topic.id, { label: topic.name, review: 0, known: 0 });
    for (const q of review) {
      const entry = map.get(q.topic);
      if (entry) entry.review += 1;
    }
    for (const q of known) {
      const entry = map.get(q.topic);
      if (entry) entry.known += 1;
    }
    return [...map.entries()].filter(([, value]) => value.review || value.known);
  });
</script>

<h1>Review queue</h1>
<p class="lead">
  Everything you marked “review again”, plus the quiz cards you got wrong. This is the page to open the day before an
  interview.
</p>

<div class="row">
  <span class="chip review">{review.length} questions to review</span>
  <span class="chip ok">{known.length} known</span>
  <span class="chip">{missed.length} missed quiz cards</span>
</div>

{#if review.length}
  <h2>Questions to review</h2>
  <ol class="rows">
    {#each review as question (question.id)}
      <li>
        <a href={questionHref(question.id)}>
          <span class="row-name">{question.text}</span>
          <span class="chip">{question.topic}</span>
          <button
            class="btn small"
            type="button"
            onclick={(event) => {
              event.preventDefault();
              mark(question.id, 'known');
            }}
          >
            Known
          </button>
        </a>
      </li>
    {/each}
  </ol>
{:else}
  <p class="muted">Nothing marked for review. Use “Review again” on a question to collect it here.</p>
{/if}

{#if missed.length}
  <h2>Quiz cards you missed</h2>
  <p><a class="btn" href="#/quiz/missed">Practise all {missed.length} missed cards</a></p>
  <ul class="rows">
    {#each missed as card (card.id)}
      <li>
        <a href={skillHref(card.topic, 'quiz')}>
          <span class="row-name">{short(card.question, 110)}</span>
          <span class="chip review">missed</span>
        </a>
      </li>
    {/each}
  </ul>
{:else}
  <p class="muted">No missed quiz cards yet.</p>
{/if}

{#if byTopic.length}
  <h2>Where your attention is</h2>
  <div class="tw">
    <table>
      <thead><tr><th>Skill</th><th>Known</th><th>To review</th></tr></thead>
      <tbody>
        {#each byTopic as [id, value] (id)}
          <tr>
            <td><a href="#/skill/{id}">{value.label}</a></td>
            <td>{value.known}</td>
            <td>{value.review}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
{/if}

<p style="margin-top:24px"><a class="btn" href="#/progress">Progress overview</a></p>
