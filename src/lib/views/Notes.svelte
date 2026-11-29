<script lang="ts">
  import { study, updateNote, deleteNote, exportJson, importJson, ago, type Note } from '$lib/stores/study';
  import { outlineSkill } from '$lib/learn';
  import { openNote } from '$lib/stores/ui';
  import Icon from '$lib/ui/Icon.svelte';

  let filter = $state<'all' | 'open' | 'notes'>('all');
  let q = $state('');
  let fileInput = $state<HTMLInputElement>();
  let message = $state('');

  const list = $derived(
    $study.notes.filter(
      (n) =>
        (filter === 'all' || (filter === 'open' ? n.kind === 'question' && !n.resolved : n.kind === 'note')) &&
        (!q.trim() || (n.text + ' ' + (n.answer ?? '') + ' ' + n.where).toLowerCase().includes(q.toLowerCase())),
    ),
  );
  const groups = $derived.by(() => {
    const map = new Map<string, Note[]>();
    for (const n of list) {
      const k = n.topic ?? 'other';
      map.set(k, [...(map.get(k) ?? []), n]);
    }
    return [...map.entries()];
  });

  function download() {
    const blob = new Blob([exportJson()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `knowledge-diary-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function upload(e: Event) {
    const file = (e.currentTarget as HTMLInputElement).files?.[0];
    if (!file) return;
    if (!confirm('Replace everything in this browser with the backup?')) return;
    message = importJson(await file.text()) ? 'Backup restored.' : 'That file is not a Knowledge Diary backup.';
  }
</script>

<div class="page notes">
  <div class="page-head">
    <div class="eyebrow">Your diary</div>
    <h1>Notes and questions</h1>
    <p class="lede">
      Everything you wrote, grouped by skill. Stored only in this browser — download a backup to move it.
    </p>
  </div>

  <div class="bar">
    <div class="seg">
      <button type="button" class:on={filter === 'all'} onclick={() => (filter = 'all')}>All</button>
      <button type="button" class:on={filter === 'open'} onclick={() => (filter = 'open')}>Open questions</button>
      <button type="button" class:on={filter === 'notes'} onclick={() => (filter = 'notes')}>Notes</button>
    </div>
    <input type="search" bind:value={q} placeholder="Filter notes" aria-label="Filter notes" />
    <button class="btn small" type="button" onclick={download}><Icon name="download" size={16} /> Backup</button>
    <button class="btn small" type="button" onclick={() => fileInput?.click()}>
      <Icon name="upload" size={16} /> Restore
    </button>
    <input bind:this={fileInput} type="file" accept="application/json" hidden onchange={upload} />
  </div>
  {#if message}<p class="tag ok">{message}</p>{/if}

  {#if !groups.length}
    <div class="empty panel">
      <h3>No notes yet</h3>
      <p class="muted">
        Open any lesson and use <b>Note</b> or <b>Ask</b> next to a section. Your notes show up beside the text and here.
      </p>
      <a class="btn primary" href="#/">Go to the path</a>
    </div>
  {/if}

  {#each groups as [topic, notes] (topic)}
    <section class="group">
      <h2>{topic === 'other' ? 'Other' : outlineSkill(topic).name}</h2>
      <div class="grid">
        {#each notes as n (n.id)}
          <article class="note" class:q={n.kind === 'question'} class:resolved={n.resolved}>
            <header>
              <span>{n.kind === 'question' ? (n.resolved ? 'Answered' : 'Open question') : 'Note'}</span>
              <time>{ago(n.updated)}</time>
            </header>
            {#if n.quote}<q>{n.quote}</q>{/if}
            <p>{n.text}</p>
            {#if n.answer}<p class="ans"><b>Answer.</b> {n.answer}</p>{/if}
            <footer>
              <button class="go" type="button" onclick={() => openNote(n)}>{n.where}</button>
              <span class="acts">
                {#if n.kind === 'question'}
                  <button type="button" onclick={() => updateNote(n.id, { resolved: !n.resolved })}>
                    {n.resolved ? 'Reopen' : 'Mark answered'}
                  </button>
                {/if}
                <button
                  type="button"
                  aria-label="Delete"
                  onclick={() => confirm('Delete this note?') && deleteNote(n.id)}
                >
                  <Icon name="trash" size={14} />
                </button>
              </span>
            </footer>
          </article>
        {/each}
      </div>
    </section>
  {/each}
</div>

<style>
  .bar {
    display: flex;
    gap: 8px;
    align-items: center;
    flex-wrap: wrap;
    margin: 24px 0;
  }
  .seg {
    display: flex;
    gap: 4px;
  }
  .seg button {
    padding: 7px 14px;
    border-radius: 999px;
    font-size: 14px;
    color: var(--muted);
    background: var(--surface);
  }
  .seg button.on {
    background: var(--ink);
    color: var(--bg);
  }
  .bar input {
    width: 240px;
    padding: 9px 14px;
    margin-left: auto;
    font-size: 14px;
  }
  .empty {
    max-width: 560px;
  }
  .empty h3 {
    margin-bottom: 6px;
  }
  .group {
    margin-top: 36px;
  }
  .group h2 {
    font-size: 22px;
    margin-bottom: 14px;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
    gap: 10px;
  }
  .note {
    background: var(--note);
    color: var(--note-ink);
    border-radius: var(--r);
    padding: 16px 18px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    font-size: 15px;
  }
  .note.q {
    background: var(--surface);
    color: var(--ink);
  }
  header,
  footer {
    display: flex;
    justify-content: space-between;
    gap: 8px;
    font-size: 12px;
    font-weight: 600;
  }
  .note.q header span {
    color: var(--accent);
  }
  .note.q.resolved header span {
    color: var(--ok);
  }
  p {
    margin: 0;
    white-space: pre-wrap;
  }
  .ans {
    color: var(--ink2);
  }
  footer {
    margin-top: auto;
    font-weight: 500;
    align-items: center;
  }
  q {
    display: block;
    quotes: none;
    font-size: 13px;
    padding-left: 10px;
    box-shadow: inset 2px 0 0 currentColor;
    opacity: 0.75;
  }
  .go {
    text-align: left;
    font-size: 12px;
  }
  footer .go {
    opacity: 0.75;
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .acts {
    display: flex;
    gap: 10px;
  }
  .acts button {
    font-size: 12px;
    font-weight: 600;
    opacity: 0.75;
  }
  @media (max-width: 820px) {
    .bar input {
      width: 100%;
      margin: 0;
    }
  }
</style>
