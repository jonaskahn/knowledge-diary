<script lang="ts" module>
  export type { Compose } from '$lib/stores/ui';
</script>

<script lang="ts">
  /**
   * Margin notes for one place (a lesson, a skill, a checkpoint). Notes are
   * sticky-note yellow; questions stay marked until you answer them.
   */
  import { study, addNote, updateNote, deleteNote, notesFor, ago, type Note } from '$lib/stores/study';
  import { openNote, type Compose } from '$lib/stores/ui';
  import Icon from './Icon.svelte';

  interface Props {
    ref: string;
    where: string;
    topic?: string;
    compose?: Compose | null;
  }
  let { ref, where, topic, compose = $bindable(null) }: Props = $props();

  const notes = $derived(notesFor(ref, $study));
  let text = $state('');
  let editing = $state<string | null>(null);
  let editText = $state('');
  let answering = $state<string | null>(null);
  let answerText = $state('');
  let field = $state<HTMLTextAreaElement>();

  $effect(() => {
    if (compose) requestAnimationFrame(() => field?.focus());
  });

  function save() {
    if (!compose || !text.trim()) return;
    addNote({
      ref: compose.ref,
      where: compose.where,
      kind: compose.kind,
      text: text.trim(),
      topic,
      quote: compose.quote,
      anchor: compose.anchor,
    });
    text = '';
    compose = null;
  }

  function onkey(e: KeyboardEvent) {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) save();
    if (e.key === 'Escape') compose = null;
  }

  function startEdit(n: Note) {
    editing = n.id;
    editText = n.text;
  }

  function saveAnswer(n: Note) {
    updateNote(n.id, { answer: answerText.trim() || undefined, resolved: true });
    answering = null;
    answerText = '';
  }

  function section(n: Note): string {
    const hash = n.ref.split('#')[1];
    return hash && n.where.includes('·') ? n.where.split('·').pop()!.trim() : '';
  }
</script>

<div class="panel-notes">
  {#each notes as n (n.id)}
    <article class="note" class:q={n.kind === 'question'} class:resolved={n.resolved}>
      <header>
        <span>
          {n.kind === 'question' ? (n.resolved ? 'Answered question' : 'Open question') : 'My note'}{section(n)
            ? ` · ${section(n)}`
            : ''}
        </span>
        <span class="tools">
          <time>{ago(n.updated)}</time>
          <button type="button" aria-label="Edit" onclick={() => startEdit(n)}><Icon name="edit" size={14} /></button>
          <button type="button" aria-label="Delete" onclick={() => confirm('Delete this note?') && deleteNote(n.id)}>
            <Icon name="trash" size={14} />
          </button>
        </span>
      </header>
      {#if editing === n.id}
        <textarea bind:value={editText} rows="3"></textarea>
        <div class="row">
          <button class="btn small" type="button" onclick={() => (editing = null)}>Cancel</button>
          <button
            class="btn small primary"
            type="button"
            onclick={() => {
              updateNote(n.id, { text: editText.trim() });
              editing = null;
            }}
          >
            Save
          </button>
        </div>
      {:else}
        <button
          class="body"
          type="button"
          onclick={() => openNote(n)}
          title={n.quote ? 'Show the text in the page' : 'Go to this place'}
        >
          {#if n.quote}<q class="no-quote">{n.quote}</q>{/if}
          <span class="txt">{n.text}</span>
        </button>
      {/if}
      {#if n.kind === 'question'}
        {#if n.answer}<p class="ans"><b>Answer.</b> {n.answer}</p>{/if}
        {#if answering === n.id}
          <textarea bind:value={answerText} rows="3" placeholder="What did you find out?"></textarea>
          <div class="row">
            <button class="btn small" type="button" onclick={() => (answering = null)}>Cancel</button>
            <button class="btn small primary" type="button" onclick={() => saveAnswer(n)}>Mark answered</button>
          </div>
        {:else if !n.resolved}
          <button
            class="link"
            type="button"
            onclick={() => {
              answering = n.id;
              answerText = n.answer ?? '';
            }}
          >
            Answer it
          </button>
        {:else}
          <button class="link" type="button" onclick={() => updateNote(n.id, { resolved: false })}>Reopen</button>
        {/if}
      {/if}
    </article>
  {/each}

  {#if compose}
    <div class="composer">
      <div class="ctop">
        <span class="eyebrow">{compose.kind === 'question' ? 'New question' : 'New note'}</span>
        <span class="muted where">{compose.where}</span>
      </div>
      {#if compose.quote}<q class="cq no-quote">{compose.quote}</q>{/if}
      <textarea
        bind:this={field}
        bind:value={text}
        onkeydown={onkey}
        rows="3"
        placeholder={compose.kind === 'question' ? 'What is not clear yet?' : 'What do you want to remember?'}
      ></textarea>
      <div class="row">
        <span class="muted kbd">⌘ Enter to save</span>
        <button class="btn small" type="button" onclick={() => (compose = null)}>Cancel</button>
        <button class="btn small primary" type="button" disabled={!text.trim()} onclick={save}>Save</button>
      </div>
    </div>
  {:else}
    {#if !notes.length}
      <p class="empty">Select any text on the page to add a note or ask a question about it.</p>
    {/if}
  {/if}
</div>

<style>
  .panel-notes {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .note {
    background: var(--note);
    color: var(--note-ink);
    border-radius: var(--r-sm);
    padding: 12px 14px;
    font-size: 14px;
    line-height: 1.5;
    animation: fade-in 0.2s ease;
  }
  .note.q {
    background: var(--surface);
    color: var(--ink);
  }
  .note.q header {
    color: var(--accent);
  }
  .note.q.resolved header {
    color: var(--ok);
  }
  header {
    display: flex;
    justify-content: space-between;
    gap: 8px;
    font-size: 12px;
    font-weight: 600;
    opacity: 0.85;
    margin-bottom: 4px;
  }
  .tools {
    display: flex;
    gap: 6px;
    align-items: center;
    font-weight: 500;
  }
  .tools button {
    opacity: 0.6;
  }
  .tools button:hover {
    opacity: 1;
  }
  p {
    margin: 0;
    white-space: pre-wrap;
  }
  .body {
    display: block;
    width: 100%;
    text-align: left;
    color: inherit;
    border-radius: 6px;
  }
  .body:hover .txt {
    text-decoration: underline;
    text-decoration-thickness: 1px;
    text-underline-offset: 3px;
  }
  .txt {
    white-space: pre-wrap;
  }
  q {
    display: block;
    quotes: none;
    font-size: 13px;
    line-height: 1.45;
    padding: 2px 0 2px 10px;
    margin: 2px 0 6px;
    box-shadow: inset 2px 0 0 currentColor;
    opacity: 0.75;
    display: -webkit-box;
    -webkit-line-clamp: 3;
    line-clamp: 3;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  .cq {
    margin-top: 8px;
    color: var(--ink2);
  }
  .ans {
    margin-top: 8px;
    color: var(--ink2);
  }
  .link {
    margin-top: 6px;
    font-size: 13px;
    font-weight: 600;
    color: var(--accent);
  }
  textarea {
    min-height: 70px;
    font-size: 14px;
    margin-top: 6px;
    background: var(--bg);
  }
  .note textarea {
    background: rgba(255, 255, 255, 0.5);
    color: inherit;
  }
  .row {
    display: flex;
    gap: 6px;
    justify-content: flex-end;
    align-items: center;
    margin-top: 8px;
  }
  .composer {
    background: var(--surface);
    border-radius: var(--r-sm);
    padding: 14px;
  }
  .ctop {
    display: flex;
    justify-content: space-between;
    gap: 8px;
    align-items: baseline;
  }
  .ctop .eyebrow {
    white-space: nowrap;
  }
  .where {
    font-size: 12px;
    text-align: right;
  }
  .kbd {
    font-size: 12px;
    margin-right: auto;
  }
  .empty {
    font-size: 13px;
    color: var(--muted);
    margin: 0;
  }
</style>
