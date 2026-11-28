<script lang="ts">
  import type { QuizCard } from '$lib/content';
  import { recordQuiz } from '$lib/stores/progress';
  import { plain } from '$lib/ui/text';

  interface Props {
    cards: QuizCard[];
    title: string;
    onclose?: () => void;
  }

  let { cards, title, onclose }: Props = $props();

  // one copy per dialog instance; the list must not reorder mid-quiz
  // svelte-ignore state_referenced_locally
  const shuffled = $state([...cards]);
  let at = $state(0);
  let picked = $state<Set<number>>(new Set());
  let checked = $state(false);
  let results = $state<boolean[]>([]);
  let dialog: HTMLDialogElement;

  $effect(() => {
    dialog?.showModal();
    return () => dialog?.close();
  });

  const card = $derived(shuffled[at]);
  const done = $derived(at >= shuffled.length);

  function toggle(option: number) {
    if (checked) return;
    const next = new Set(picked);
    if (!card?.multi) next.clear();
    if (next.has(option)) next.delete(option);
    else next.add(option);
    picked = next;
  }

  function check() {
    if (!card) return;
    const correct = card.answers.length === picked.size && card.answers.every((answer) => picked.has(answer));
    checked = true;
    results = [...results, correct];
    recordQuiz(card.id, correct);
  }

  function next() {
    at += 1;
    picked = new Set();
    checked = false;
  }

  function optionState(index: number): string {
    if (!checked || !card) return '';
    const right = card.answers.includes(index);
    const chosen = picked.has(index);
    if (right && chosen) return 'right';
    if (!right && chosen) return 'wrong';
    if (right) return 'missed';
    return '';
  }

  function close() {
    dialog?.close();
    onclose?.();
  }

  function onKey(event: KeyboardEvent) {
    if (checked) {
      if (event.key === 'Enter') next();
      return;
    }
    const n = Number(event.key);
    if (n >= 1 && n <= (card?.options.length ?? 0)) {
      event.preventDefault();
      toggle(n - 1);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      check();
    }
  }
</script>

<svelte:window onkeydown={onKey} />

<dialog
  class="qz"
  bind:this={dialog}
  oncancel={(event) => {
    event.preventDefault();
    close();
  }}
>
  <header class="qz-head">
    <div>
      <h2 style="margin:0 0 4px;font-size:20px">{title}</h2>
      <p class="muted" style="margin:0;font-size:13px">
        {done
          ? `Finished ${results.filter(Boolean).length} of ${results.length}`
          : `Card ${at + 1} of ${shuffled.length}`}
      </p>
    </div>
    <span class="spacer"></span>
    <button class="btn" type="button" onclick={close}>Close</button>
  </header>

  <div class="qz-dots" aria-hidden="true">
    {#each shuffled as entry, index (entry.id)}
      <span class:ok={results[index] === true} class:bad={results[index] === false} class:now={index === at}></span>
    {/each}
  </div>

  <div class="qz-body">
    {#if done}
      <h3>Result</h3>
      <p class="lead">
        {results.filter(Boolean).length} of {results.length} correct.
        {#if results.includes(false)}Missed cards are collected in your review queue.{:else}Nothing missed.{/if}
      </p>
      <div class="row">
        <a class="btn" href="#/done" onclick={close}>Review queue</a>
        <button
          class="btn primary"
          type="button"
          onclick={() => {
            at = 0;
            picked = new Set();
            checked = false;
            results = [];
          }}
        >
          Again
        </button>
      </div>
    {:else if card}
      <p style="font-size:17px;font-weight:500">{card.question}</p>
      {#if card.multi}<p class="muted" style="font-size:13px">Select all that apply.</p>{/if}
      {#each card.options as option, index (index)}
        <label class="qz-opt" data-state={optionState(index)}>
          <input
            type={card.multi ? 'checkbox' : 'radio'}
            name="qz-option"
            checked={picked.has(index)}
            onchange={() => toggle(index)}
            disabled={checked}
          />
          <span>{option}</span>
        </label>
      {/each}
      {#if checked}
        <div class="say" style="margin-top:14px">
          <b>Why</b>
          <p>{plain(card.why)}</p>
        </div>
      {/if}
    {/if}
  </div>

  {#if !done}
    <footer class="qz-foot">
      <span class="muted" style="font-size:12.5px">Number keys choose · Enter checks</span>
      <span class="spacer"></span>
      {#if checked}
        <button class="btn primary" type="button" onclick={next}>Next</button>
      {:else}
        <button class="btn primary" type="button" onclick={check} disabled={!picked.size}>Check</button>
      {/if}
    </footer>
  {/if}
</dialog>
