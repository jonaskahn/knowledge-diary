<script lang="ts">
  /**
   * One skill, one scroll.
   *
   * Every section renders in learning order on this page: see the mechanism,
   * name the parts, compare the options, learn what breaks, do the drills,
   * practise, test, read the sources, check where you stand. The sticky rail on
   * the left is the index; section URLs are preserved so a deep link still lands
   * on the right section without remounting the page.
   */
  import { onMount } from 'svelte';
  import { loadTopic, glossaryOf, questionGroups, stageForTopic, type Topic, type Overlay } from '$lib/content';
  import { overlayOf } from '$lib/content';
  import { progress, mark, toggleDrill, toggleGlossary } from '$lib/stores/progress';
  import { skillHref, TABS, SECTION_LABEL, walkStep, type Tab } from '$lib/nav';
  import { fmtPercent, plain, short, sentenceCase } from '$lib/ui/text';
  import { contextsFor } from '$lib/ui/corpus';
  import Figure from '$lib/ui/Figure.svelte';
  import QuestionCard from '$lib/ui/QuestionCard.svelte';
  import QuizDialog from '$lib/ui/QuizDialog.svelte';
  import Three from '$lib/ui/Three.svelte';
  import type { ExplainerSpec } from '$lib/three/explainer-types';

  interface Props {
    id: string;
    tab: string;
  }

  let { id, tab }: Props = $props();

  let topic = $state<Topic | null>(null);
  let overlay = $state<Overlay | undefined>();
  let loading = $state(true);
  let quizOpen = $state(false);
  /** Harvested drills come first, then authored ones; the split is what makes a
   * drill's progress key stable when an overlay is added later. */
  let harvestedDrills = $state(0);
  let level = $state<'all' | 'b' | 'i' | 'a'>('all');
  let group = $state<'core' | 'senior' | 'deep'>('core');
  let filter = $state('');
  let showKnown = $state(true);
  let active = $state<Tab>('study');

  onMount(() => {
    let cancelled = false;
    loading = true;
    loadTopic(id).then((loaded) => {
      if (cancelled) return;
      topic = loaded ?? null;
      overlay = overlayOf(id);
      harvestedDrills = Math.max((loaded?.drills.length ?? 0) - (overlay?.drills?.length ?? 0), 0);
      loading = false;
    });
    return () => {
      cancelled = true;
    };
  });

  const stage = $derived(stageForTopic(id));
  const groups = $derived(topic ? questionGroups(topic) : []);
  const glossary = $derived(topic ? glossaryOf(topic, overlay) : []);
  let explainer = $state<ExplainerSpec | undefined>(undefined);
  $effect(() => {
    const wanted = overlay?.explainer;
    if (!wanted) {
      explainer = undefined;
      return;
    }
    let cancelled = false;
    import('$lib/three/Explainer').then((mod) => {
      if (!cancelled) explainer = mod.explainerById(wanted);
    });
    return () => {
      cancelled = true;
    };
  });

  const currentGroup = $derived(groups.find((g) => g.id === group) ?? groups[0]);

  const shown = $derived.by(() => {
    const list = currentGroup?.questions ?? [];
    return list.filter((q) => {
      if (level !== 'all' && q.level !== level) return false;
      if (!showKnown && $progress.known[q.id]) return false;
      if (filter.trim()) {
        const hay = `${q.text} ${q.kind}`.toLowerCase();
        if (
          !filter
            .toLowerCase()
            .split(/\s+/)
            .filter(Boolean)
            .every((term) => hay.includes(term))
        )
          return false;
      }
      return true;
    });
  });

  const knownInTopic = $derived.by(() => {
    if (!topic) return 0;
    return topic.questions.filter((q) => $progress.known[q.id]).length;
  });

  const masteryPct = $derived(topic ? knownInTopic / Math.max(topic.questions.length, 1) : 0);

  const tabCount = $derived.by(() => {
    const empty: Record<string, number> = {};
    if (!topic) return empty;
    return <Record<string, number>>{
      glossary: glossary.length,
      cheat: topic.compareTables.length + (overlay?.numbers?.length ?? 0),
      pitfalls: topic.pitfalls.length,
      // drills are merged in loadTopic, so the topic already holds both sets
      drills: topic.drills.length,
      refs: overlay?.refs?.length ?? 0,
      questions: topic.questions.length,
      quiz: topic.quiz.length,
    };
  });

  /** A short progress signal per section, shown as a dot in the rail. */
  const done = $derived.by(() => {
    if (!topic) return <Record<string, boolean>>{};
    return <Record<string, boolean>>{
      questions: knownInTopic === topic.questions.length && topic.questions.length > 0,
      quiz:
        topic.quiz.length > 0 && topic.quiz.every((card) => $progress.quizSeen[card.id] && !$progress.missed[card.id]),
      drills: topic.drills.length > 0 && topic.drills.every((_, i) => $progress.drills[drillKey(i)]),
      glossary: glossary.length > 0 && glossary.every((entry) => $progress.glossary[entry.term]),
    };
  });

  let conceptStep = $state({ at: 0 });
  const paragraphs = $derived(
    topic ? [plain(topic.introHtml), ...topic.questions.map((q) => plain(q.answerHtml))] : [],
  );

  /* ------------------------------------------------------------- section nav */

  /** Progress key for the i-th drill, matching what earlier versions stored. */
  function drillKey(index: number): string {
    return index < harvestedDrills ? `${id}-${index}` : `${id}-authored-${index - harvestedDrills}`;
  }

  function hashTab(value: string): Tab {
    return (TABS as readonly string[]).includes(value) ? (value as Tab) : 'study';
  }

  function scrollToSection(section: Tab, smooth = true) {
    const element = document.getElementById(`s-${section}`);
    if (!element) return;
    active = section;
    element.scrollIntoView({ behavior: smooth ? 'smooth' : 'instant', block: 'start' });
  }

  /**
   * Rail clicks keep the section URL but scroll instead of routing, so the page
   * is never torn down and re-fetched just to move down a long article.
   */
  function jump(event: MouseEvent, section: Tab) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    history.replaceState(null, '', skillHref(id, section));
    scrollToSection(section);
  }

  $effect(() => {
    // an incoming link (or the back button) selects the section and scrolls to it
    const wanted = hashTab(tab);
    if (loading) return;
    active = wanted;
    scrollToSection(wanted, false);
  });

  $effect(() => {
    if (loading) return;
    // highlight the section under the reading position as the reader scrolls
    const sections = TABS.map((name) => document.getElementById(`s-${name}`)).filter(Boolean) as HTMLElement[];
    if (!sections.length) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        const name = visible?.target.id.replace(/^s-/, '');
        if (name && (TABS as readonly string[]).includes(name)) active = name as Tab;
      },
      { rootMargin: '-45% 0px -45% 0px', threshold: 0 },
    );
    for (const section of sections) observer.observe(section);
    return () => observer.disconnect();
  });
</script>

{#if loading}
  <p class="muted">Loading {id}…</p>
{:else if !topic}
  <h1>Unknown skill</h1>
  <p><a href="#/">Back to the map</a></p>
{:else}
  {@const t = topic}
  <p class="muted">
    <a href="#/">Platform</a>
    {#if stage}
      / <a href="#/stage/{stage.id}">{stage.name}</a>{/if}
    / {t.name}
  </p>

  <header class="skill-head">
    <div>
      <h1>{t.title}</h1>
      {#if t.cv}<p class="cv">{t.cv}</p>{/if}
      <p class="role"><strong>Its job here:</strong> {t.role}</p>
    </div>
    <div class="skill-stat">
      <span class="num">{knownInTopic}/{t.questions.length}</span>
      <span class="lbl">questions known</span>
      <div class="meter"><span style="width:{(knownInTopic / Math.max(t.questions.length, 1)) * 100}%"></span></div>
      {#if t.quiz.length}
        <button class="btn small" type="button" style="margin-top:10px" onclick={() => (quizOpen = true)}>
          Quiz ({t.quiz.length})
        </button>
      {/if}
    </div>
  </header>

  <div class="skill-layout">
    <nav class="sectionnav" aria-label="Sections of {t.name}">
      <p class="nav-label">On this page</p>
      <ol>
        {#each TABS as item (item)}
          <li>
            <a
              href={skillHref(id, item)}
              aria-current={active === item ? 'true' : undefined}
              data-empty={!tabCount[item] && item !== 'study' && item !== 'master' ? 'true' : undefined}
              onclick={(event) => jump(event, item)}
            >
              <span class="nav-name">{SECTION_LABEL[item]}</span>
              {#if tabCount[item]}<span class="nav-count">{tabCount[item]}</span>{/if}
              {#if done[item]}<span class="nav-done" aria-label="done">●</span>{/if}
            </a>
          </li>
        {/each}
      </ol>
      <div class="nav-foot">
        <a class="btn small" href="#/skill/{id}/questions">Practise</a>
        <a class="btn small" href="#/path">Learning path</a>
      </div>
    </nav>

    <div class="skill-body">
      <section id="s-study" class="sec">
        <h2 class="sec-title">Overview</h2>
        <div class="prose">{@html t.introHtml}</div>

        {#if overlay?.primer}
          <div class="card primer">
            <h3>Primer</h3>
            <p>{@html overlay.primer}</p>
          </div>
        {/if}

        <div class="figures">
          {#each t.figures as figure, index (index)}
            <Figure {figure} {index} />
          {/each}
        </div>

        {#if overlay?.pitch60}
          <div class="say">
            <b>Say it in 60 seconds</b>
            <p>{@html overlay.pitch60}</p>
          </div>
        {/if}

        {#if overlay?.probes?.length}
          <h3>Likely probes</h3>
          <ul class="probes">
            {#each overlay.probes as probe (probe.q)}
              <li><strong>{probe.q}</strong> <span class="muted">{probe.why}</span></li>
            {/each}
          </ul>
        {/if}
      </section>

      <section id="s-explainer" class="sec">
        <h2 class="sec-title">Explainer</h2>
        {#if explainer}
          <p class="lead">{explainer.title}</p>
          <div class="explainer">
            <Three
              class="stage3d explainer3d"
              label={explainer.title}
              hint={`${explainer.nodes.length} nodes · ${explainer.steps.length} steps`}
              scene={(host, params) =>
                import('$lib/three/Explainer').then((mod) =>
                  mod.mount(host, params as { spec: ExplainerSpec; state: { at: number } }),
                )}
              params={{ spec: explainer, state: conceptStep }}
            >
              <ol>
                {#each explainer.steps as step (step.title)}
                  <li>{step.title}</li>
                {/each}
              </ol>
            </Three>
          </div>
          <div class="steps">
            {#each explainer.steps as step, index (step.title)}
              <button
                class="step"
                type="button"
                aria-current={conceptStep.at === index ? 'step' : undefined}
                onclick={() => (conceptStep = { at: index })}
              >
                <span class="step-num">{index + 1}</span>
                <span>
                  <strong>{step.title}</strong>
                  <span class="step-body">{step.body}</span>
                </span>
              </button>
            {/each}
          </div>
          <div class="row">
            <button class="btn" type="button" onclick={() => (conceptStep = { at: Math.max(0, conceptStep.at - 1) })}>
              ← Back
            </button>
            <button
              class="btn primary"
              type="button"
              onclick={() => {
                const last = (explainer?.steps.length ?? 1) - 1;
                conceptStep = { at: Math.min(last, conceptStep.at + 1) };
              }}
            >
              Next →
            </button>
          </div>
        {:else if glossary.length}
          <p class="muted">Concept map: every term in this skill, linked where the book mentions them together.</p>
          <Three
            class="stage3d concept3d"
            label="Concept map for {t.name}"
            hint="generated from this skill's prose"
            scene={(host, params) => import('$lib/three/Constellation').then((mod) => mod.mount(host, params as never))}
            params={{
              terms: glossary.slice(0, 22),
              paragraphs,
              isKnown: (term: string) => Boolean($progress.glossary[term]),
            }}
          >
            <p>{glossary.map((g) => g.term).join(', ')}</p>
          </Three>
        {:else}
          <p class="muted">No terms to map yet.</p>
        {/if}
      </section>

      <section id="s-glossary" class="sec">
        <h2 class="sec-title">Glossary <span class="count">{glossary.length}</span></h2>
        <p class="lead">Terms this skill expects you to own. Tick one when you can define it without notes.</p>
        {#if glossary.length}
          <div class="gloss">
            {#each glossary as entry (entry.term)}
              {@const contexts = contextsFor(t, entry.term, 2)}
              <article class="gloss-item" class:done={$progress.glossary[entry.term]}>
                <header>
                  <h3>{entry.term}</h3>
                  <span class="chip {entry.def ? 'ok' : 'draft'}">
                    {entry.def ? (entry.kind === 'authored' ? 'reviewed' : 'from the book') : 'needs definition'}
                  </span>
                  <span class="spacer"></span>
                  <button
                    class="btn small"
                    type="button"
                    aria-pressed={Boolean($progress.glossary[entry.term])}
                    onclick={() => toggleGlossary(entry.term)}
                  >
                    I know it
                  </button>
                </header>
                {#if entry.def}
                  <p>{entry.def}</p>
                {:else}
                  <p class="muted">
                    No definition written yet. The book uses it {entry.occ} time{entry.occ === 1 ? '' : 's'}:
                  </p>
                  {#if contexts.length}
                    <blockquote>{contexts[0]}</blockquote>
                  {/if}
                {/if}
                {#if entry.why}<p class="muted why">Why it is asked: {entry.why}</p>{/if}
              </article>
            {/each}
          </div>
        {:else}
          <p class="muted">No glossary terms extracted for this skill yet.</p>
        {/if}
      </section>

      <section id="s-cheat" class="sec">
        <h2 class="sec-title">Cheat sheet</h2>
        <p class="lead">
          The card you would want in the interview: defaults, limits and the comparisons, in one place.
        </p>
        {#each t.compareTables as table, index (index)}
          <h3>{sentenceCase(table.heading || table.caption)}</h3>
          <div class="prose">{@html table.html}</div>
        {/each}
        {#if overlay?.numbers?.length}
          <h3>Numbers worth quoting</h3>
          <dl class="kv">
            {#each overlay.numbers as entry (entry.claim)}
              <dt><code>{entry.ref}</code></dt>
              <dd>{entry.claim}</dd>
            {/each}
          </dl>
        {/if}
        {#if t.keyPoints.length}
          <h3>Key points</h3>
          {#each t.keyPoints as point (point)}
            <div class="prose">{@html point}</div>
          {/each}
        {/if}
      </section>

      <section id="s-pitfalls" class="sec">
        <h2 class="sec-title">Pitfalls <span class="count">{t.pitfalls.length}</span></h2>
        <p class="lead">
          Symptom → cause → how to detect → fix. Harvested from the book's failure notes and reviewed by hand; anything
          without a fix points at the question that covers it.
        </p>
        {#if t.pitfalls.length}
          <div class="pitfalls">
            {#each t.pitfalls as pitfall, index (index)}
              <article class="pitfall">
                <header>
                  <span class="num">{index + 1}</span>
                  <p class="symptom">{pitfall.symptom}</p>
                </header>
                <dl class="kv">
                  {#if pitfall.cause}<dt>Cause</dt>
                    <dd>{pitfall.cause}</dd>{/if}
                  {#if pitfall.detect}<dt>Detect</dt>
                    <dd>{pitfall.detect}</dd>{/if}
                  {#if pitfall.fix}
                    <dt>Fix</dt>
                    <dd>{pitfall.fix}</dd>
                  {:else}
                    <dt>Fix</dt>
                    <dd class="muted">
                      not written yet — see question <a href="#/q/{pitfall.source}">{pitfall.source}</a>
                    </dd>
                  {/if}
                </dl>
              </article>
            {/each}
          </div>
        {:else}
          <p class="muted">No pitfalls extracted for this skill yet.</p>
        {/if}
      </section>

      <section id="s-drills" class="sec">
        <h2 class="sec-title">Drills</h2>
        <p class="lead">Things to do rather than read. Tick one when you have actually done it.</p>
        <ol class="drills">
          {#each t.drills as drill, index (index)}
            {@const key = drillKey(index)}
            <li class:done={$progress.drills[key]}>
              <button
                class="drill"
                type="button"
                aria-pressed={Boolean($progress.drills[key])}
                onclick={() => toggleDrill(key)}
              >
                <span class="box" aria-hidden="true">{$progress.drills[key] ? '✓' : ''}</span>
                <span>{drill.body}</span>
              </button>
            </li>
          {/each}
        </ol>
      </section>

      <section id="s-questions" class="sec">
        <h2 class="sec-title">Questions <span class="count">{t.questions.length}</span></h2>
        <div class="row filters">
          <div class="segmented" role="group" aria-label="Question group">
            {#each groups as g (g.id)}
              <button type="button" aria-pressed={group === g.id} onclick={() => (group = g.id)}>
                {g.label} ({g.questions.length})
              </button>
            {/each}
          </div>
          <div class="segmented" role="group" aria-label="Level">
            <button type="button" aria-pressed={level === 'all'} onclick={() => (level = 'all')}>All levels</button>
            <button type="button" aria-pressed={level === 'b'} onclick={() => (level = 'b')}>Beginner</button>
            <button type="button" aria-pressed={level === 'i'} onclick={() => (level = 'i')}>Intermediate</button>
            <button type="button" aria-pressed={level === 'a'} onclick={() => (level = 'a')}>Advanced</button>
          </div>
          <button class="btn" type="button" aria-pressed={!showKnown} onclick={() => (showKnown = !showKnown)}>
            {showKnown ? 'Hide known' : 'Show known'}
          </button>
          <input
            class="filter"
            type="search"
            placeholder="Filter these questions"
            value={filter}
            oninput={(event) => (filter = (event.currentTarget as HTMLInputElement).value)}
          />
        </div>

        <p class="muted" style="font-size:13.5px">
          {shown.length} of {currentGroup?.questions.length ?? 0} shown ·
          {knownInTopic}/{t.questions.length} known
        </p>

        {#each shown as question (question.id)}
          <QuestionCard {question} onmark={(value) => mark(question.id, value)} />
        {:else}
          <p class="muted">No questions match. Change the level or show known questions.</p>
        {/each}
      </section>

      <section id="s-quiz" class="sec">
        <h2 class="sec-title">Quiz <span class="count">{t.quiz.length}</span></h2>
        {#if t.quiz.length}
          <p class="lead">{t.quiz.length} cards for this skill. Multiple choice, sometimes more than one answer.</p>
          <button class="btn primary" type="button" onclick={() => (quizOpen = true)}>Start quiz</button>
          <ul class="rows" style="margin-top:16px">
            {#each t.quiz as card, index (card.id)}
              <li>
                <a href="#/quiz/{card.id}">
                  <span class="num">{index + 1}</span>
                  <span class="row-name">{card.question}</span>
                  {#if $progress.missed[card.id]}<span class="chip review">missed</span>{/if}
                </a>
              </li>
            {/each}
          </ul>
        {:else}
          <p class="muted">No quiz cards for this skill.</p>
        {/if}
      </section>

      <section id="s-refs" class="sec">
        <h2 class="sec-title">References <span class="count">{overlay?.refs?.length ?? 0}</span></h2>
        {#if overlay?.refs?.length}
          <ul class="refs">
            {#each overlay.refs as ref (ref.id)}
              <li>
                <a href={ref.url} rel="noreferrer noopener" target="_blank">{ref.title}</a>
                {#if ref.as_of}<span class="chip">{ref.as_of}</span>{/if}
              </li>
            {/each}
          </ul>
        {:else}
          <p class="lead">Canonical sources for this skill.</p>
          <p class="muted">
            Not written yet. The citation linter will require a reference here for every number quoted on this page.
          </p>
        {/if}
      </section>

      <section id="s-master" class="sec">
        <h2 class="sec-title">Mastery</h2>
        <p class="lead">Mastery for {t.name} = retrieval + explanation + drills.</p>
        <div class="mastery">
          <div class="card">
            <h3>Retrieval</h3>
            <p class="big">{fmtPercent(masteryPct)}</p>
            <p class="muted">
              {knownInTopic} of {t.questions.length} questions marked known, {t.questions.filter(
                (q) => $progress.again[q.id],
              ).length} to review.
            </p>
            <div class="meter"><span style="width:{masteryPct * 100}%"></span></div>
          </div>
          <div class="card">
            <h3>Vocabulary</h3>
            <p class="big">{glossary.filter((g) => $progress.glossary[g.term]).length}/{glossary.length}</p>
            <p class="muted">
              Terms you marked as known. Coverage of authored definitions: {glossary.filter(
                (g) => g.kind === 'authored',
              ).length}.
            </p>
          </div>
          <div class="card">
            <h3>Drills</h3>
            <p class="big">{t.drills.filter((_, i) => $progress.drills[`${id}-${i}`]).length}/{t.drills.length}</p>
            <p class="muted">Done, not read.</p>
          </div>
          <div class="card">
            <h3>Quiz</h3>
            <p class="big">
              {t.quiz.filter((c) => $progress.quizSeen[c.id] && !$progress.missed[c.id]).length}/{t.quiz.length}
            </p>
            <p class="muted">Cards answered correctly at least once.</p>
          </div>
        </div>
        <h3>Next step</h3>
        <p>
          {#if walkStep(`#/skill/${id}`, 1)}
            {@const next = walkStep(`#/skill/${id}`, 1)!}
            <a class="btn primary" href={next.route}>{short(next.label, 70)} →</a>
          {/if}
          <a class="btn" href="#/skill/{id}/questions">Practise the questions</a>
        </p>
      </section>

      <nav class="stepnav" aria-label="Walk">
        {#if walkStep(`#/skill/${id}`, -1)}
          {@const previous = walkStep(`#/skill/${id}`, -1)!}
          <a class="btn" href={previous.route}>← {short(previous.label, 40)}</a>
        {/if}
        <span class="spacer"></span>
        {#if walkStep(`#/skill/${id}`, 1)}
          {@const nextStep = walkStep(`#/skill/${id}`, 1)!}
          <a class="btn primary" href={nextStep.route}>{short(nextStep.label, 40)} →</a>
        {/if}
      </nav>
    </div>
  </div>

  {#if quizOpen}
    <QuizDialog cards={t.quiz} title={`${t.name} quiz`} onclose={() => (quizOpen = false)} />
  {/if}
{/if}

<style>
  .skill-head {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 200px;
    gap: 24px;
    align-items: start;
  }
  .cv {
    font-size: 13px;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--muted);
    margin: 0 0 6px;
  }
  .role {
    font-size: 16px;
    margin-bottom: 4px;
  }
  .skill-stat .num {
    display: block;
    font-size: 26px;
    letter-spacing: -0.02em;
    font-variant-numeric: tabular-nums;
  }
  .skill-stat .lbl {
    font-size: 13px;
    color: var(--muted);
  }

  .skill-layout {
    display: grid;
    grid-template-columns: 210px minmax(0, 1fr);
    gap: 40px;
    align-items: start;
    margin-top: 8px;
  }
  .sectionnav {
    position: sticky;
    top: 72px;
  }
  .nav-label {
    font-size: 12px;
    text-transform: uppercase;
    letter-spacing: 0.09em;
    color: var(--muted);
    margin: 0 0 8px;
  }
  .sectionnav ol {
    list-style: none;
    padding: 0;
    margin: 0;
    max-width: none;
  }
  .sectionnav li {
    margin: 1px 0;
  }
  .sectionnav a {
    display: flex;
    gap: 8px;
    align-items: baseline;
    padding: 6px 10px;
    border-radius: 8px;
    text-decoration: none;
    color: var(--muted);
    font-size: 14.5px;
  }
  .sectionnav a:hover {
    background: var(--hover);
    color: var(--ink);
  }
  .sectionnav a[aria-current='true'] {
    background: var(--stage);
    color: var(--ink);
    font-weight: 500;
  }
  .sectionnav a[data-empty='true'] {
    opacity: 0.5;
  }
  .nav-name {
    flex: 1;
  }
  .nav-count {
    font-size: 12.5px;
    font-variant-numeric: tabular-nums;
  }
  .nav-done {
    color: var(--ok);
    font-size: 9px;
  }
  .nav-foot {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
    margin-top: 14px;
  }

  .sec {
    padding-top: 30px;
    margin-top: 4px;
    scroll-margin-top: 70px;
  }
  .sec:first-child {
    padding-top: 0;
  }
  .sec-title {
    font-size: 25px;
    margin: 0 0 14px;
    padding-bottom: 8px;
    border-bottom: 1px solid var(--line);
  }
  .sec-title .count {
    font-size: 14px;
    font-weight: 400;
    color: var(--muted);
    font-variant-numeric: tabular-nums;
  }
  .skill-body {
    min-width: 0;
  }

  .primer {
    margin: 18px 0;
  }
  .primer h3 {
    margin-top: 0;
  }
  .figures {
    display: grid;
    gap: 16px;
  }
  .gloss {
    display: grid;
    gap: 12px;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 380px), 1fr));
  }
  .gloss-item {
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--card);
    padding: 12px 14px;
  }
  .gloss-item.done {
    border-color: color-mix(in oklab, var(--ok) 45%, transparent);
  }
  .gloss-item header {
    display: flex;
    gap: 8px;
    align-items: center;
    margin-bottom: 6px;
  }
  .gloss-item h3 {
    margin: 0;
    font-size: 16px;
  }
  .gloss-item p {
    font-size: 15.5px;
    margin: 0 0 6px;
  }
  .gloss-item blockquote {
    margin: 6px 0;
    padding-left: 10px;
    border-left: 2px solid var(--line-strong);
    font-size: 14.5px;
    color: var(--muted);
  }
  .why {
    font-size: 14px;
  }
  .probes {
    padding-left: 20px;
    max-width: 100ch;
  }
  .probes li {
    margin: 8px 0;
  }
  .explainer {
    margin-bottom: 14px;
  }
  /* steps sit under the canvas, in as many columns as the width allows */
  .steps {
    display: grid;
    gap: 10px;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr));
    margin-bottom: 14px;
  }
  .step {
    display: grid;
    grid-template-columns: 26px 1fr;
    gap: 10px;
    text-align: left;
    font: inherit;
    color: inherit;
    background: var(--card);
    border: 1px solid var(--line);
    border-radius: var(--radius);
    padding: 11px 13px;
    cursor: pointer;
  }
  .step[aria-current='step'] {
    border-color: var(--action);
    background: var(--stage);
  }
  .step-num {
    font-size: 13px;
    color: var(--muted);
    font-variant-numeric: tabular-nums;
  }
  .step-body {
    display: block;
    font-size: 14.5px;
    color: var(--muted);
    margin-top: 3px;
  }
  .pitfalls {
    display: grid;
    gap: 12px;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 420px), 1fr));
  }
  .pitfall {
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--card);
    padding: 13px 15px;
    font-size: 15.5px;
  }
  .pitfall header {
    display: flex;
    gap: 10px;
    align-items: baseline;
  }
  .pitfall .num {
    font-size: 13px;
    color: var(--muted);
    font-variant-numeric: tabular-nums;
  }
  .pitfall .symptom {
    margin: 0;
    font-weight: 500;
  }
  .drills {
    padding-left: 0;
    list-style: none;
    max-width: none;
  }
  .drills li {
    margin: 6px 0;
  }
  .drill {
    display: flex;
    gap: 10px;
    text-align: left;
    font: inherit;
    font-size: 15.5px;
    width: 100%;
    background: var(--card);
    border: 1px solid var(--line);
    border-radius: var(--radius);
    padding: 11px 13px;
    color: inherit;
    cursor: pointer;
  }
  .drill:hover {
    border-color: var(--action);
  }
  .box {
    width: 18px;
    height: 18px;
    border-radius: 5px;
    border: 1px solid var(--line-strong);
    display: grid;
    place-items: center;
    font-size: 12px;
    color: var(--ok);
    flex: none;
    margin-top: 2px;
  }
  li.done .box {
    border-color: var(--ok);
    background: color-mix(in oklab, var(--ok) 12%, transparent);
  }
  .refs {
    padding-left: 20px;
  }
  .refs li {
    margin: 7px 0;
    font-size: 15.5px;
  }
  .mastery {
    display: grid;
    gap: 12px;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 220px), 1fr));
  }
  .mastery .big {
    font-size: 28px;
    margin: 4px 0;
    letter-spacing: -0.02em;
    font-variant-numeric: tabular-nums;
  }
  .filters {
    margin-top: 0;
  }
  .filter {
    font: inherit;
    font-size: 14.5px;
    padding: 7px 11px;
    border-radius: 9px;
    border: 1px solid var(--line-strong);
    background: var(--card);
    color: inherit;
    min-width: 220px;
  }

  @media (max-width: 900px) {
    .skill-layout {
      grid-template-columns: minmax(0, 1fr);
      gap: 0;
    }
    .sectionnav {
      position: sticky;
      top: 53px;
      z-index: 20;
      background: color-mix(in oklab, var(--ground) 94%, transparent);
      backdrop-filter: blur(8px);
      margin: 0 -18px 8px;
      padding: 8px 14px;
      border-bottom: 1px solid var(--line);
    }
    .sectionnav .nav-label,
    .sectionnav .nav-foot {
      display: none;
    }
    .sectionnav ol {
      display: flex;
      gap: 4px;
      overflow-x: auto;
      scrollbar-width: none;
    }
    .sectionnav a {
      white-space: nowrap;
      font-size: 14px;
      padding: 6px 10px;
    }
    .skill-head {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
