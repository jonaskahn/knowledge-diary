<script lang="ts">
  /**
   * Study session: a short, mixed run through the book.
   *
   * Order is deliberate — everything you marked for review first, then questions
   * you have never seen, then a light shuffle so two sessions in a row do not look
   * identical. Ten cards by default, because a session you finish beats a session
   * you abandon.
   */
  import { onMount } from 'svelte';
  import { questionIndex, loadTopic, type Question, type Topic } from '$lib/content';
  import { progress, mark } from '$lib/stores/progress';
  import { goto, hashOf } from '$lib/nav';
  import { short } from '$lib/ui/text';

  const SIZE = 10;

  let deck = $state<Question[]>([]);
  let at = $state(0);
  let revealed = $state(false);
  let results = $state<('known' | 'review')[]>([]);
  let loading = $state(true);

  function shuffle<T>(list: T[]): T[] {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  onMount(() => {
    let cancelled = false;
    (async () => {
      const state = $progress;
      const review = shuffle(questionIndex.filter((q) => state.again[q.id]));
      const unseen = shuffle(questionIndex.filter((q) => !state.known[q.id] && !state.again[q.id]));
      const seen = shuffle(questionIndex.filter((q) => state.known[q.id]));

      const picks = [...review, ...unseen, ...seen].slice(0, SIZE);
      const topics = new Map<string, Topic>();
      for (const id of new Set(picks.map((q) => q.topic))) {
        const topic = await loadTopic(id);
        if (topic) topics.set(id, topic);
      }
      if (cancelled) return;
      deck = picks
        .map((pick) => topics.get(pick.topic)?.questions.find((q) => q.id === pick.id))
        .filter(Boolean) as Question[];
      loading = false;
    })();
    return () => {
      cancelled = true;
    };
  });

  const card = $derived(deck[at]);
  const done = $derived(!loading && at >= deck.length);

  function grade(value: 'known' | 'review') {
    if (!card) return;
    mark(card.id, value);
    results = [...results, value];
    revealed = false;
    at += 1;
  }

  function onKey(event: KeyboardEvent) {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest('input, textarea, select')) return;
    const key = event.key.toLowerCase();
    if (!revealed && (key === 's' || event.key === ' ' || event.key === 'Enter')) {
      event.preventDefault();
      revealed = true;
    } else if (revealed && (key === 'k' || key === 'r')) {
      event.preventDefault();
      grade(key === 'k' ? 'known' : 'review');
    }
  }
</script>

<svelte:window onkeydown={onKey} />

{#if loading}
  <p class="muted">Building a session from your progress…</p>
{:else if !deck.length}
  <h1>Nothing to practise yet</h1>
  <p class="lead">
    Open a skill and mark a few questions, then come back — the session mixes review, unseen and known cards.
  </p>
  <p><a class="btn primary" href="#/path">Follow the learning path</a></p>
{:else if done}
  <h1>Session finished</h1>
  <p class="lead">
    {results.filter((r) => r === 'known').length} known · {results.filter((r) => r === 'review').length} to review, out of
    {results.length}.
  </p>
  <div class="row">
    <button class="btn primary" type="button" onclick={() => location.reload()}>Another session</button>
    <a class="btn" href="#/done">Review queue</a>
    <a class="btn" href="#/progress">Progress</a>
  </div>
  {#if results.some((r) => r === 'review')}
    <h2>Marked for review</h2>
    <ol class="rows">
      {#each deck as q, index (q.id)}
        {#if results[index] === 'review'}
          <li><a href={hashOf('q', q.id)}><span class="row-name">{short(q.text, 100)}</span></a></li>
        {/if}
      {/each}
    </ol>
  {/if}
{:else if card}
  <div class="session-head">
    <p class="muted">Session · card {at + 1} of {deck.length}</p>
    <div class="dots" aria-hidden="true">
      {#each deck as _, index (index)}
        <span class:done={index < at} class:now={index === at} class:review={results[index] === 'review'}></span>
      {/each}
    </div>
  </div>

  <h1 class="qt">{card.text}</h1>
  <p class="muted">
    <a href="#/skill/{card.topic}">{card.topic}</a> · {card.kind}
  </p>

  {#if revealed}
    <div class="prose ans">
      {@html card.answerHtml}
      {#if card.say}{@html card.say.replace(/<div class="say">|<\/div>$/g, '')}{/if}
    </div>
    <div class="row" style="margin-top:18px">
      <button class="btn primary" type="button" onclick={() => grade('known')}>
        Known <span class="muted">K</span>
      </button>
      <button class="btn" type="button" onclick={() => grade('review')}>
        Review again <span class="muted">R</span>
      </button>
    </div>
  {:else}
    <button class="btn primary" type="button" onclick={() => (revealed = true)}>
      Show the answer <span class="muted">S</span>
    </button>
  {/if}

  <p class="keys">
    Answer out loud first. Revealing the text too early is how studying feels productive without being productive.
  </p>
{/if}

<style>
  .session-head {
    display: flex;
    gap: 14px;
    align-items: center;
    flex-wrap: wrap;
    margin-bottom: 6px;
  }
  .session-head .muted {
    margin: 0;
    font-size: 13px;
  }
  .dots {
    display: flex;
    gap: 4px;
  }
  .dots span {
    width: 22px;
    height: 5px;
    border-radius: 99px;
    background: var(--stage);
  }
  .dots span.done {
    background: var(--ok);
  }
  .dots span.review {
    background: var(--warn);
  }
  .dots span.now {
    background: var(--action);
  }
  .qt {
    font-size: clamp(21px, 2.6vw, 29px);
    max-width: 34ch;
  }
  .ans {
    border-top: 1px solid var(--line);
    padding-top: 14px;
    margin-top: 6px;
  }
</style>
