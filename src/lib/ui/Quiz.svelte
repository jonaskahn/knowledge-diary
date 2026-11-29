<script lang="ts">
  import type { QuizCard } from '$lib/content';
  import { answerQuiz } from '$lib/stores/study';
  import Icon from './Icon.svelte';

  interface Props {
    card: QuizCard;
    onanswered?: (correct: boolean) => void;
  }
  let { card, onanswered }: Props = $props();

  let picked = $state<number[]>([]);
  let checked = $state(false);

  const correct = $derived(picked.length === card.answers.length && picked.every((p) => card.answers.includes(p)));

  function pick(i: number) {
    if (checked) return;
    if (card.multi) picked = picked.includes(i) ? picked.filter((p) => p !== i) : [...picked, i];
    else {
      picked = [i];
      check();
    }
  }

  function check() {
    checked = true;
    answerQuiz(card.id, correct);
    onanswered?.(correct);
  }

  function reset() {
    picked = [];
    checked = false;
  }

  const KEYS = 'ABCDEFG';
</script>

<div class="quiz">
  <h3 class="q">{card.question}</h3>
  {#if card.multi}<p class="muted hint">Pick all that are true.</p>{/if}
  <div class="opts">
    {#each card.options as option, i (i)}
      {@const isAns = card.answers.includes(i)}
      <button
        type="button"
        class="opt"
        class:sel={picked.includes(i)}
        class:right={checked && isAns}
        class:wrong={checked && !isAns}
        class:miss={checked && picked.includes(i) && !isAns}
        aria-pressed={picked.includes(i)}
        onclick={() => pick(i)}
      >
        <span class="k">{KEYS[i]}</span><span>{option}</span>
        {#if checked && isAns}<span class="mark"><Icon name="check" /></span>{/if}
      </button>
    {/each}
  </div>
  {#if card.multi && !checked}
    <button class="btn primary" type="button" disabled={!picked.length} onclick={check}>Check</button>
  {/if}
  {#if checked}
    <div class="why" class:ok={correct}>
      <b>{correct ? 'Right.' : 'Not quite.'}</b>
      {card.why}
      {#if !correct}<button class="btn small ghost" type="button" onclick={reset}>Try again</button>{/if}
    </div>
  {/if}
</div>

<style>
  .q {
    font-size: 22px;
    line-height: 1.35;
    margin-bottom: 6px;
  }
  .hint {
    font-size: 14px;
    margin: 0;
  }
  .opts {
    display: grid;
    gap: 8px;
    margin: 16px 0;
  }
  .opt {
    display: flex;
    gap: 14px;
    align-items: center;
    text-align: left;
    padding: 14px 18px;
    border-radius: var(--r-sm);
    background: var(--surface);
    font-weight: 500;
    transition: background 0.15s;
  }
  .opt:hover {
    background: var(--surface2);
  }
  .opt.sel {
    box-shadow: inset 0 0 0 2px var(--ink);
  }
  .k {
    font: 600 12px var(--mono);
    width: 26px;
    height: 26px;
    border-radius: 7px;
    background: var(--bg);
    display: grid;
    place-items: center;
    flex: none;
  }
  .mark {
    margin-left: auto;
  }
  .right {
    background: var(--ok-soft);
    color: var(--ok);
    box-shadow: none;
  }
  .wrong {
    opacity: 0.45;
  }
  .miss {
    opacity: 1;
    box-shadow: inset 0 0 0 2px var(--accent);
  }
  .why {
    background: var(--accent-soft);
    border-radius: var(--r);
    padding: 14px 18px;
    font-size: 15px;
    color: var(--ink);
    animation: fade-in 0.2s ease;
  }
  .why.ok {
    background: var(--ok-soft);
  }
  .why b {
    margin-right: 4px;
  }
</style>
