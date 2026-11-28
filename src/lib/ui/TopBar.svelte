<script lang="ts">
  import { counts, questionIndex, stages, topicList } from '$lib/content';
  import { progress, PASSES, setPass } from '$lib/stores/progress';

  interface Props {
    oncontents: () => void;
    ontoggleTheme: () => void;
    onaccent: (accent: 'blue' | 'green' | 'yellow' | 'ink') => void;
    onexpand: boolean;
  }

  let { oncontents, ontoggleTheme, onaccent, onexpand }: Props = $props();

  const known = $derived(Object.keys($progress.known).length);

  const ACCENTS = [
    { id: 'blue', label: 'Blue' },
    { id: 'green', label: 'Green' },
    { id: 'yellow', label: 'Yellow' },
    { id: 'ink', label: 'Ink' },
  ] as const;
</script>

<header class="top">
  <a class="brand" href="#/" aria-label="Knowledge hub, back to the platform map">
    <span class="mark" aria-hidden="true"></span><span class="wordmark">Knowledge hub</span>
  </a>
  <span class="progress">{known} / {questionIndex.length} known</span>
  <span class="spacer"></span>

  <div class="segmented" role="group" aria-label="Walk depth">
    {#each Object.entries(PASSES) as [id, pass] (id)}
      <button
        type="button"
        aria-pressed={$progress.pass === id}
        title={pass.note}
        onclick={() => setPass(id as 'map' | 'core' | 'all')}
      >
        {pass.label}
      </button>
    {/each}
  </div>

  <div class="accents" role="group" aria-label="Accent colour">
    {#each ACCENTS as accent (accent.id)}
      <button
        type="button"
        class="swatch {accent.id}"
        aria-label={accent.label}
        aria-pressed={$progress.accent === accent.id}
        onclick={() => onaccent(accent.id)}
      ></button>
    {/each}
  </div>

  <a class="btn ghost search" href="#/search" aria-label="Search the whole book">
    <span class="search-word">Search</span>
  </a>
  <button class="btn" type="button" onclick={ontoggleTheme}>
    {$progress.theme === 'night' ? 'Paper' : 'Night'}
  </button>
  <button class="btn contents" type="button" aria-expanded={onexpand} onclick={oncontents}>Contents</button>
</header>

<style>
  .accents {
    display: inline-flex;
    gap: 4px;
    align-items: center;
  }
  .swatch {
    width: 18px;
    height: 18px;
    border-radius: 50%;
    border: 1px solid var(--line-strong);
    cursor: pointer;
    padding: 0;
    background: var(--swatch-blue);
  }
  .swatch.green {
    background: var(--swatch-green);
  }
  .swatch.yellow {
    background: var(--swatch-yellow);
  }
  .swatch.ink {
    background: var(--ink);
  }
  .swatch[aria-pressed='true'] {
    outline: 2px solid var(--action);
    outline-offset: 2px;
  }
  .contents {
    display: none;
  }
  .brand {
    white-space: nowrap;
  }
  @media (max-width: 1100px) {
    .segmented {
      display: none;
    }
  }
  @media (max-width: 800px) {
    .wordmark {
      display: none;
    }
    .search-word {
      display: none;
    }
    .brand .mark {
      width: 26px;
      height: 26px;
    }
  }
  @media (max-width: 960px) {
    .contents {
      display: inline-flex;
    }
    .accents {
      display: none;
    }
  }
</style>
