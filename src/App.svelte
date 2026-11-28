<script lang="ts">
  import { onMount } from 'svelte';
  import TopBar from '$lib/ui/TopBar.svelte';
  import Rail from '$lib/ui/Rail.svelte';
  import Overview from '$lib/views/Overview.svelte';
  import Stage from '$lib/views/Stage.svelte';
  import Skill from '$lib/views/Skill.svelte';
  import Question from '$lib/views/Question.svelte';
  import Compare from '$lib/views/Compare.svelte';
  import QuizRoute from '$lib/views/QuizRoute.svelte';
  import Path from '$lib/views/Path.svelte';
  import Decisions from '$lib/views/Decisions.svelte';
  import Numbers from '$lib/views/Numbers.svelte';
  import Progress from '$lib/views/Progress.svelte';
  import Done from '$lib/views/Done.svelte';
  import Session from '$lib/views/Session.svelte';
  import SearchRoute from '$lib/views/SearchRoute.svelte';
  import NotFound from '$lib/views/NotFound.svelte';
  import { route, routeKey, goto, hashOf, walkStep } from '$lib/nav';
  import { questionIndex, walk } from '$lib/content';
  import { progress, rememberRoute, setAccent, setTheme } from '$lib/stores/progress';

  let railOpen = $state(false);
  let view: HTMLElement;

  const page = $derived($route);

  $effect(() => {
    const current = $route;
    rememberRoute(current.raw);
    railOpen = false;
    // keep the document title honest for tabs, history and screen readers
    const label = titleFor(current.kind, current.id);
    document.title = label ? `${label} · Knowledge hub` : 'Knowledge hub';
    if (view && current.kind !== 'overview') view.scrollIntoView({ block: 'start' });
  });

  $effect(() => {
    document.documentElement.dataset.theme = $progress.theme;
    document.documentElement.dataset.accent = $progress.accent;
  });

  function titleFor(kind: string, id?: string): string {
    if (kind === 'skill' && id) return questionIndex.find((q) => q.topic === id)?.topic ?? id;
    if (kind === 'question' && id) return questionIndex.find((q) => q.id === id)?.text ?? id;
    const map: Record<string, string> = {
      overview: 'One platform',
      path: 'Learning path',
      decisions: 'Decision index',
      numbers: 'Numbers sheet',
      progress: 'Progress',
      done: 'Review queue',
      session: 'Study session',
      search: 'Search',
    };
    return map[kind] ?? '';
  }

  onMount(() => {
    // restore theme preference from the pre-paint script's decision
    const prefersNight = matchMedia('(prefers-color-scheme: dark)').matches;
    if (!localStorage.getItem('architect-walk-theme') && prefersNight) setTheme('night');
  });

  function onKey(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const target = event.target as HTMLElement | null;
    const typing = target?.closest('input, textarea, select, [contenteditable]');
    if (event.key === '/' && !typing) {
      event.preventDefault();
      document.querySelector<HTMLInputElement>('#rail-search')?.focus();
      railOpen = true;
      return;
    }
    if (event.key === 'Escape' && railOpen) {
      railOpen = false;
      return;
    }
    if (typing) return;
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      if (target?.closest('.tw, .svgw, pre, .segmented, .tabs, .stage3d, dialog')) return;
      const next = walkStep(location.hash || '#/', event.key === 'ArrowRight' ? 1 : -1);
      if (next) {
        event.preventDefault();
        goto(next.route);
      }
    }
  }
</script>

<svelte:window onkeydown={onKey} />

<TopBar
  oncontents={() => (railOpen = !railOpen)}
  onexpand={railOpen}
  ontoggleTheme={() => setTheme($progress.theme === 'night' ? 'paper' : 'night')}
  onaccent={(accent) => setAccent(accent)}
/>

<div class="frame">
  <Rail open={railOpen} onclose={() => (railOpen = false)} />
  <div class="column">
    <main id="view" bind:this={view} tabindex="-1">
      {#key $routeKey}
        {#if page.kind === 'overview'}
          <Overview />
        {:else if page.kind === 'stage'}
          <Stage id={page.id ?? ''} />
        {:else if page.kind === 'skill'}
          <Skill id={page.id ?? ''} tab={page.tab ?? 'study'} />
        {:else if page.kind === 'question'}
          <Question id={page.id ?? ''} />
        {:else if page.kind === 'compare'}
          <Compare id={page.id ?? ''} />
        {:else if page.kind === 'quiz'}
          <QuizRoute id={page.id ?? ''} />
        {:else if page.kind === 'path'}
          <Path />
        {:else if page.kind === 'decisions'}
          <Decisions />
        {:else if page.kind === 'numbers'}
          <Numbers />
        {:else if page.kind === 'progress'}
          <Progress />
        {:else if page.kind === 'done'}
          <Done />
        {:else if page.kind === 'session'}
          <Session />
        {:else if page.kind === 'search'}
          <SearchRoute query={page.id ?? ''} />
        {:else}
          <NotFound />
        {/if}
      {/key}
    </main>
    <p class="keys">
      <strong>Keys:</strong>
      {#if page.kind === 'question'}
        arrows move between questions · <kbd>K</kbd> known · <kbd>R</kbd> review · <kbd>Esc</kbd> back to the skill.
      {:else if page.kind === 'skill'}
        arrows walk the whole map · <kbd>/</kbd> search · each tab keeps its own scroll position.
      {:else if page.kind === 'quiz'}
        number keys choose · <kbd>Enter</kbd> checks · <kbd>Esc</kbd> closes.
      {:else}
        arrows walk the map · <kbd>/</kbd> searches the whole book · <kbd>Esc</kbd> closes the contents.
      {/if}
    </p>
  </div>
</div>

<style>
  kbd {
    font-family: inherit;
    font-size: 0.85em;
    border: 1px solid var(--line-strong);
    border-radius: 5px;
    padding: 0 4px;
    background: var(--card);
  }
</style>
