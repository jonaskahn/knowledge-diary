<script lang="ts">
  /**
   * Write first, then compare. The draft is kept, the sample is revealed on
   * demand, and a self-rating feeds the revise schedule.
   */
  import { study, saveDraft, rate, type Rating } from '$lib/stores/study';

  interface Props {
    id: string;
    sampleHtml?: string;
    points?: string[];
    sayHtml?: string;
    placeholder?: string;
    sampleLabel?: string;
    why?: string;
  }
  let {
    id,
    sampleHtml,
    points = [],
    sayHtml,
    placeholder = 'Your answer…',
    sampleLabel = 'Sample answer',
    why,
  }: Props = $props();

  let shown = $state(false);
  // svelte-ignore state_referenced_locally
  let draft = $state($study.drafts[id] ?? '');
  const rated = $derived($study.rating[id]?.r);

  let timer: ReturnType<typeof setTimeout>;
  function oninput() {
    clearTimeout(timer);
    timer = setTimeout(() => saveDraft(id, draft), 400);
  }

  const LABELS: [Rating, string][] = [
    [0, 'Missed a lot'],
    [1, 'Mostly'],
    [2, 'Nailed it'],
  ];
</script>

<div class="answer">
  <label class="sr-only" for="a-{id}">Your answer</label>
  <textarea id="a-{id}" bind:value={draft} {oninput} {placeholder}></textarea>
  {#if sampleHtml}
    {#if !shown}
      <button class="btn reveal" type="button" onclick={() => (shown = true)}>Show {sampleLabel.toLowerCase()}</button>
    {:else}
      <div class="sample">
        <h4>{sampleLabel}</h4>
        <div class="prose">{@html sampleHtml}</div>
        {#if sayHtml && !sampleHtml.includes('class="say"')}<div class="prose">{@html sayHtml}</div>{/if}
        {#if why}<p class="why"><b>Why this works.</b> {why}</p>{/if}
        {#if points.length}
          <div class="points">
            <span class="muted">Points to hit</span>
            {#each points as p (p)}<span class="tag ok">{p}</span>{/each}
          </div>
        {/if}
        <div class="self">
          <span class="muted">How did you do?</span>
          {#each LABELS as [r, label] (r)}
            <button
              class="btn small"
              class:on={rated === r}
              type="button"
              aria-pressed={rated === r}
              onclick={() => rate(id, r)}
            >
              {label}
            </button>
          {/each}
        </div>
      </div>
    {/if}
  {/if}
</div>

<style>
  .reveal {
    margin-top: 12px;
  }
  .sample {
    margin-top: 16px;
    background: var(--surface);
    border-radius: var(--r);
    padding: 22px 24px;
    animation: fade-in 0.25s ease;
  }
  .sample h4 {
    font-size: 13px;
    font-family: var(--text);
    font-weight: 600;
    color: var(--muted);
    text-transform: uppercase;
    letter-spacing: 0.06em;
    margin-bottom: 10px;
  }
  .sample :global(.say) {
    background: var(--bg);
  }
  .why {
    font-size: 15px;
    color: var(--ink2);
    margin: 12px 0 0;
  }
  .points {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
    margin-top: 14px;
    font-size: 13px;
  }
  .self {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
    margin-top: 16px;
    font-size: 14px;
  }
  .self .btn {
    background: var(--bg);
  }
  .self .btn.on {
    background: var(--ink);
    color: var(--bg);
  }
</style>
