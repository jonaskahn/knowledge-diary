<script lang="ts">
  import { route, routeKey } from '$lib/nav';
  import { study } from '$lib/stores/study';
  import { outlineSkill } from '$lib/learn';
  import { stages } from '$lib/content';
  import TopBar from '$lib/ui/TopBar.svelte';
  import BottomNav from '$lib/ui/BottomNav.svelte';
  import SearchPalette from '$lib/ui/SearchPalette.svelte';
  import NotesDrawer from '$lib/ui/NotesDrawer.svelte';
  import SelectionNote from '$lib/ui/SelectionNote.svelte';
  import Home from '$lib/views/Home.svelte';
  import Skill from '$lib/views/Skill.svelte';
  import Lesson from '$lib/views/Lesson.svelte';
  import Checkpoint from '$lib/views/Checkpoint.svelte';
  import Notes from '$lib/views/Notes.svelte';
  import Revise from '$lib/views/Revise.svelte';
  import Search from '$lib/views/Search.svelte';
  import QuestionRedirect from '$lib/views/QuestionRedirect.svelte';
  import NotFound from '$lib/views/NotFound.svelte';

  let searching = $state(false);
  let systemDark = $state(typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches);
  const page = $derived($route);
  const dark = $derived($study.theme === 'dark' || ($study.theme === 'system' && systemDark));

  $effect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const on = (e: MediaQueryListEvent) => (systemDark = e.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  });

  $effect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#1a1a1c' : '#ffffff');
  });

  // title + scroll to top on navigation (not when only the lesson step changes)
  $effect(() => {
    void $routeKey;
    const r = $route;
    const base = 'Knowledge Diary';
    let label = '';
    if (r.kind === 'skill' || r.kind === 'lesson') label = outlineSkill(r.id ?? '').name;
    if (r.kind === 'lesson') label = `${outlineSkill(r.id ?? '').lessons[r.n ?? 0]?.title ?? ''} · ${label}`;
    if (r.kind === 'checkpoint') label = `Checkpoint · ${stages.find((s) => s.id === r.id)?.name ?? ''}`;
    if (r.kind === 'notes') label = 'Notes';
    if (r.kind === 'revise') label = 'Revise';
    document.title = label ? `${label} · ${base}` : base;
    if (!r.step && !r.tool) window.scrollTo(0, 0);
  });

  function onkey(e: KeyboardEvent) {
    const typing = (e.target as HTMLElement | null)?.closest('input, textarea, select, [contenteditable]');
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      searching = !searching;
    } else if (e.key === '/' && !typing && !searching) {
      e.preventDefault();
      searching = true;
    }
  }
</script>

<svelte:window onkeydown={onkey} />

<a class="sr-only" href="#main">Skip to content</a>
<TopBar onsearch={() => (searching = true)} {dark} />

<main id="main">
  {#key $routeKey}
    {#if page.kind === 'home'}
      <Home />
    {:else if page.kind === 'skill'}
      <Skill id={page.id ?? ''} tool={page.tool} />
    {:else if page.kind === 'lesson'}
      <Lesson id={page.id ?? ''} n={page.n ?? 0} step={page.step} />
    {:else if page.kind === 'checkpoint'}
      <Checkpoint id={page.id ?? ''} />
    {:else if page.kind === 'notes'}
      <Notes />
    {:else if page.kind === 'revise'}
      <Revise />
    {:else if page.kind === 'search'}
      <Search query={page.id ?? ''} />
    {:else if page.kind === 'question'}
      <QuestionRedirect id={page.id ?? ''} />
    {:else}
      <NotFound />
    {/if}
  {/key}
</main>

<BottomNav onsearch={() => (searching = true)} />
<SearchPalette bind:open={searching} />
<NotesDrawer />
<SelectionNote />
