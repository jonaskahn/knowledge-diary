<script lang="ts">
  /** ⌘K / "/" palette over the whole book plus your own notes. */
  import { goto } from '$lib/nav';
  import { KIND_LABEL, hrefOf, search } from '$lib/search';
  import type { Hit } from '$lib/search-types';
  import { study, type Note } from '$lib/stores/study';
  import { openNote } from '$lib/stores/ui';
  import Icon from './Icon.svelte';

  interface Props {
    open: boolean;
    initial?: string;
  }
  let { open = $bindable(false), initial = '' }: Props = $props();

  let dialog = $state<HTMLDialogElement>();
  let input = $state<HTMLInputElement>();
  // svelte-ignore state_referenced_locally
  let query = $state(initial);
  let results = $state<{ href: string; title: string; kind: string; sub: string; note?: Note }[]>([]);
  let at = $state(0);
  let timer: ReturnType<typeof setTimeout>;

  $effect(() => {
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      requestAnimationFrame(() => input?.select());
    } else if (!open && dialog.open) dialog.close();
  });

  function noteHits(q: string) {
    const needle = q.toLowerCase();
    return $study.notes
      .filter((n) => n.text.toLowerCase().includes(needle) || (n.answer ?? '').toLowerCase().includes(needle))
      .slice(0, 5)
      .map((n) => ({
        note: n,
        href: noteHref(n.ref),
        title: n.text,
        kind: n.kind === 'question' ? 'My question' : 'My note',
        sub: n.where,
      }));
  }

  function noteHref(ref: string): string {
    const [kind, rest] = ref.split(':');
    const base = (rest ?? '').split('#')[0];
    if (kind === 'lesson') return `#/lesson/${base}`;
    if (kind === 'skill') return `#/skill/${base}`;
    if (kind === 'checkpoint') return `#/checkpoint/${base}`;
    return '#/notes';
  }

  function run(value: string) {
    query = value;
    at = 0;
    clearTimeout(timer);
    if (value.trim().length < 2) {
      results = [];
      return;
    }
    timer = setTimeout(async () => {
      const hits = await search(value, 14);
      results = [
        ...noteHits(value),
        ...hits.map(({ hit }: { hit: Hit }) => ({
          href: hrefOf(hit),
          title: hit.title,
          kind: KIND_LABEL[hit.k] ?? hit.k,
          sub: hit.n,
        })),
      ];
    }, 80);
  }

  function pick(href: string, note?: Note) {
    open = false;
    if (note) openNote(note);
    else goto(href);
  }

  function onkey(e: KeyboardEvent) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      at = Math.min(results.length - 1, at + 1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      at = Math.max(0, at - 1);
    } else if (e.key === 'Enter' && results[at]) pick(results[at].href, results[at].note);
  }
</script>

<dialog bind:this={dialog} onclose={() => (open = false)} onclick={(e) => e.target === dialog && (open = false)}>
  <div class="box">
    <div class="field">
      <Icon name="search" />
      <input
        bind:this={input}
        type="search"
        value={query}
        oninput={(e) => run(e.currentTarget.value)}
        onkeydown={onkey}
        placeholder="Search skills, questions, terms, your notes"
        aria-label="Search"
      />
      <kbd>Esc</kbd>
    </div>
    {#if results.length}
      <ul>
        {#each results as r, i (r.href + i)}
          <li>
            <a
              href={r.href}
              class:on={i === at}
              onclick={(e) => {
                e.preventDefault();
                pick(r.href, r.note);
              }}
              onmouseenter={() => (at = i)}
            >
              <span class="kind">{r.kind}</span>
              <span class="t">{r.title}</span>
              {#if r.sub}<span class="sub">{r.sub}</span>{/if}
            </a>
          </li>
        {/each}
      </ul>
    {:else if query.trim().length >= 2}
      <p class="empty muted">Nothing found for "{query}".</p>
    {:else}
      <p class="empty muted">Type at least two letters. ↑ ↓ to move, Enter to open.</p>
    {/if}
  </div>
</dialog>

<style>
  dialog {
    border: 0;
    padding: 0;
    background: transparent;
    width: min(680px, calc(100vw - 24px));
    margin: 12vh auto auto;
    color: var(--ink);
  }
  dialog::backdrop {
    background: rgba(0, 0, 0, 0.35);
    backdrop-filter: blur(3px);
  }
  .box {
    background: var(--bg);
    border-radius: var(--r-lg);
    box-shadow: var(--shadow);
    overflow: hidden;
  }
  .field {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 6px 16px;
    background: var(--surface);
    color: var(--muted);
  }
  input {
    background: transparent;
    padding: 14px 0;
    font-size: 17px;
  }
  input:focus {
    box-shadow: none;
  }
  kbd {
    font: 12px var(--mono);
    background: var(--surface2);
    padding: 1px 6px;
    border-radius: 5px;
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 8px;
    max-height: 60vh;
    overflow-y: auto;
  }
  a {
    display: grid;
    grid-template-columns: 96px 1fr;
    gap: 2px 12px;
    padding: 10px 12px;
    border-radius: var(--r-sm);
  }
  a.on {
    background: var(--surface);
  }
  .kind {
    font-size: 12px;
    font-weight: 600;
    color: var(--accent);
    padding-top: 2px;
  }
  .t {
    font-weight: 500;
  }
  .sub {
    grid-column: 2;
    font-size: 13px;
    color: var(--muted);
  }
  .empty {
    padding: 20px;
    margin: 0;
    font-size: 14px;
  }
</style>
