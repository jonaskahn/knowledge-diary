<script lang="ts">
  import type { Question } from '$lib/content';
  import { statusOf } from '$lib/stores/progress';

  interface Props {
    question: Question;
    topicName?: string;
    open?: boolean;
    onmark?: (value: 'known' | 'review') => void;
  }

  let { question, topicName = '', open = false, onmark }: Props = $props();
  // the initial value is intentional (question route opens the card); later
  // changes are driven by the user's clicks
  // svelte-ignore state_referenced_locally
  let expanded = $state(open);
  const status = $derived(statusOf(question.id));
</script>

<article class="qx" class:open={expanded}>
  <button class="head" type="button" aria-expanded={expanded} onclick={() => (expanded = !expanded)}>
    <span class="toggle" aria-hidden="true">{expanded ? '−' : '+'}</span>
    <span class="meta">
      <span class="chip level-{question.level}">
        {question.level === 'b' ? 'Beginner' : question.level === 'i' ? 'Intermediate' : 'Advanced'}
      </span>
      {#if question.kind}<span class="chip">{question.kind}</span>{/if}
      {#if topicName}<span class="chip">{topicName}</span>{/if}
      {#if status}
        <span class="chip {status}">{status === 'known' ? 'Known' : 'Review'}</span>
      {/if}
    </span>
    <span class="qt">{question.text}</span>
  </button>

  {#if expanded}
    <div class="ans prose">
      {@html question.answerHtml}
      {#if question.say}
        <div class="say">{@html question.say.replace(/<div class="say">|<\/div>$/g, '')}</div>
      {/if}
      {#if question.example}
        <div class="ex">{@html question.example.replace(/<div class="ex">|<\/div>$/g, '')}</div>
      {/if}
      {#if onmark}
        <div class="row actions">
          <button type="button" class="btn small" aria-pressed={status === 'known'} onclick={() => onmark?.('known')}>
            Known
          </button>
          <button type="button" class="btn small" aria-pressed={status === 'review'} onclick={() => onmark?.('review')}>
            Review again
          </button>
        </div>
      {/if}
    </div>
  {/if}
</article>

<style>
  .qx {
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--card);
    margin: 8px 0;
    overflow: hidden;
  }
  .head {
    display: grid;
    grid-template-columns: 18px 1fr;
    gap: 4px 10px;
    width: 100%;
    text-align: left;
    font: inherit;
    color: inherit;
    background: transparent;
    border: 0;
    padding: 11px 13px;
    cursor: pointer;
  }
  .head:hover {
    background: var(--hover);
  }
  .toggle {
    grid-row: span 2;
    color: var(--muted);
    font-size: 14px;
    line-height: 1.4;
  }
  .meta {
    display: flex;
    gap: 5px;
    flex-wrap: wrap;
    align-items: center;
  }
  .qt {
    font-size: 15px;
    font-weight: 500;
    line-height: 1.4;
  }
  .ans {
    position: relative;
    padding: 0 16px 12px 40px;
    border-top: 1px solid var(--line);
    font-size: 15px;
  }
  .ans :global(> p:first-child) {
    margin-top: 12px;
  }
  .actions {
    margin-top: 14px;
  }
  @media (max-width: 640px) {
    .ans {
      padding-left: 16px;
    }
  }
</style>
