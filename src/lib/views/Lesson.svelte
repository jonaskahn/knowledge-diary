<script lang="ts">
  import { tick } from 'svelte';
  import {
    loadSkill,
    allLessonKeys,
    outline,
    STEP_LABEL,
    type Lesson,
    type LoadedSkill,
    type StepId,
  } from '$lib/learn';
  import { stageForTopic } from '$lib/content';
  import { study, reachStep, openLesson, finishLesson } from '$lib/stores/study';
  import { checkpointHref, goto, lessonHref, skillHref } from '$lib/nav';
  import Quiz from '$lib/ui/Quiz.svelte';
  import AnswerBox from '$lib/ui/AnswerBox.svelte';
  import NotePanel, { type Compose } from '$lib/ui/NotePanel.svelte';
  import Figure from '$lib/ui/Figure.svelte';
  import Explainer from '$lib/ui/Explainer.svelte';
  import Icon from '$lib/ui/Icon.svelte';

  interface Props {
    id: string;
    n: number;
    step?: StepId;
  }
  let { id, n, step }: Props = $props();

  let skill = $state<LoadedSkill | undefined>();
  let failed = $state(false);
  let compose = $state<Compose | null>(null);
  let active = $state<StepId>('learn');
  let copied = $state<string | null>(null);

  const lesson = $derived<Lesson | undefined>(skill?.lessons[n]);
  const stage = $derived(stageForTopic(id));
  const steps = $derived.by(() => {
    if (!lesson) return [] as StepId[];
    const out: StepId[] = ['learn'];
    if (lesson.example) out.push('example');
    if (lesson.check) out.push('check');
    if (lesson.interview) out.push('interview');
    if (lesson.exercise) out.push('exercise');
    return out;
  });
  const ref = $derived(`lesson:${id}/${n}`);
  const where = $derived(lesson ? `${skill?.topic.name} · ${lesson.title}` : '');
  const reached = $derived($study.step[`${id}/${n}`] ?? 0);
  const done = $derived(!!$study.done[`${id}/${n}`]);

  /** next place to go after finishing */
  const nextHref = $derived.by(() => {
    if (!skill) return '#/';
    if (n + 1 < skill.lessons.length) return lessonHref(id, n + 1);
    const st = outline().find((s) => s.skills.some((k) => k.id === id));
    if (st) {
      const at = st.skills.findIndex((k) => k.id === id);
      const nextSkill = st.skills[at + 1];
      return nextSkill ? lessonHref(nextSkill.id, 0) : checkpointHref(st.stage.id);
    }
    return '#/';
  });
  const prevHref = $derived.by(() => {
    const keys = allLessonKeys();
    const at = keys.findIndex((k) => k.key === `${id}/${n}`);
    const prev = keys[at - 1];
    return prev ? lessonHref(prev.topic, prev.index) : undefined;
  });
  const visual = $derived.by(() => {
    if (!skill) return undefined;
    if (n === 0 && skill.overlay?.explainer) return { kind: '3d' as const, id: skill.overlay.explainer };
    const figs = skill.topic.figures;
    if (!figs.length) return undefined;
    return { kind: 'fig' as const, fig: figs[Math.min(n === 0 ? 0 : (n - 1) % figs.length, figs.length - 1)] };
  });

  $effect(() => {
    let live = true;
    skill = undefined;
    failed = false;
    loadSkill(id).then((s) => {
      if (!live) return;
      if (!s || !s.lessons[n]) failed = true;
      else skill = s;
    });
    openLesson(`${id}/${n}`);
    return () => (live = false);
  });

  // scroll to a requested step once the lesson is rendered
  $effect(() => {
    if (!lesson || !step) return;
    tick().then(() => document.getElementById(`s-${step}`)?.scrollIntoView({ block: 'start' }));
  });

  // follow reading position: active step + furthest step reached
  $effect(() => {
    if (!lesson) return;
    const key = `${id}/${n}`;
    const order = steps;
    let io: IntersectionObserver | undefined;
    let live = true;
    tick().then(() => {
      if (!live) return;
      io = new IntersectionObserver(
        (entries) => {
          for (const e of entries) {
            if (!e.isIntersecting) continue;
            const s = e.target.id.replace('s-', '') as StepId;
            active = s;
            reachStep(key, order.indexOf(s));
          }
        },
        { rootMargin: '-30% 0px -60% 0px' },
      );
      document.querySelectorAll('.sec[id^="s-"]').forEach((el) => io!.observe(el));
    });
    return () => {
      live = false;
      io?.disconnect();
    };
  });

  function note(section: StepId, kind: 'note' | 'question') {
    compose = { ref: `${ref}#${section}`, where: `${where} · ${STEP_LABEL[section]}`, kind };
    document.querySelector('.aside')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  async function copyLink(section: StepId) {
    const url = `${location.origin}${location.pathname}${lessonHref(id, n, section)}`;
    try {
      await navigator.clipboard.writeText(url);
      copied = section;
      setTimeout(() => (copied = null), 1500);
    } catch {
      /* clipboard blocked */
    }
  }

  function finish() {
    finishLesson(`${id}/${n}`);
    goto(nextHref);
  }
</script>

{#if failed}
  <div class="page">
    <h1>Lesson not found</h1>
    <p><a class="btn" href={skillHref(id)}>Back to the skill</a></p>
  </div>
{:else if !lesson || !skill}
  <div class="page"><p class="muted">Loading…</p></div>
{:else}
  <div class="page lesson">
    <nav class="rail no-print" aria-label="Lesson steps">
      <a class="crumb" href={skillHref(id)}><Icon name="back" size={14} /> {skill.topic.name}</a>
      <span class="count muted">Lesson {n + 1} of {skill.lessons.length}</span>
      {#each steps as s, i (s)}
        <a class="rs" class:on={active === s} class:done={i < reached || done} href={lessonHref(id, n, s)}>
          <span class="d"></span>{STEP_LABEL[s]}
        </a>
      {/each}
      <span class="time muted">About {lesson.minutes} min</span>
    </nav>

    <article class="read">
      <div class="eyebrow">{stage?.name ?? ''} · {skill.topic.name}</div>
      <h1>{lesson.title}</h1>
      {#if done}<p class="tag ok"><Icon name="check" size={14} /> Done — reading again resets the revise clock</p>{/if}

      <section class="sec" id="s-learn">
        {@render tools('learn')}
        <div class="eyebrow">{steps.indexOf('learn') + 1} · Learn</div>
        {#each lesson.learn as card, i (card.id)}
          <div class="card">
            <h2 class:first={i === 0}>{card.title}</h2>
            {#if card.key}<div class="key">{card.key}</div>{/if}
            <div class="prose">{@html card.html}</div>
          </div>
        {/each}
      </section>

      {#if lesson.example}
        <section class="sec" id="s-example">
          {@render tools('example')}
          <div class="eyebrow">{steps.indexOf('example') + 1} · Real-life example</div>
          <h2>{lesson.example.title}</h2>
          <div class="story prose">{@html lesson.example.html}</div>
        </section>
      {/if}

      {#if lesson.check}
        <section class="sec" id="s-check">
          {@render tools('check')}
          <div class="eyebrow">{steps.indexOf('check') + 1} · Quick check</div>
          {#key lesson.check.id}<Quiz card={lesson.check} />{/key}
        </section>
      {/if}

      {#if lesson.interview}
        <section class="sec" id="s-interview">
          {@render tools('interview')}
          <div class="eyebrow">{steps.indexOf('interview') + 1} · Interview question</div>
          <h2>“{lesson.interview.question}”</h2>
          <p class="muted hint">Answer first, out loud or in writing. Then compare. About 2 minutes.</p>
          {#key lesson.interview.id}
            <AnswerBox
              id={lesson.interview.id}
              sampleHtml={lesson.interview.sampleHtml}
              points={lesson.interview.points}
              sayHtml={lesson.interview.sayHtml}
            />
          {/key}
        </section>
      {/if}

      {#if lesson.exercise}
        <section class="sec" id="s-exercise">
          {@render tools('exercise')}
          <div class="eyebrow">{steps.indexOf('exercise') + 1} · Exercise</div>
          <h2>Do it</h2>
          <p class="prose">{lesson.exercise.body}</p>
          {#if lesson.exercise.hint}
            <details>
              <summary>Hint</summary>
              <p class="muted">{lesson.exercise.hint}</p>
            </details>
          {/if}
          {#key lesson.exercise.id}
            <AnswerBox
              id={lesson.exercise.id}
              sampleHtml={lesson.exercise.sampleHtml}
              placeholder="Your plan, a few lines…"
            />
          {/key}
        </section>
      {/if}

      <div class="foot no-print">
        {#if prevHref}<a class="btn" href={prevHref}><Icon name="back" /> Previous</a>{:else}<span></span>{/if}
        <button class="btn primary" type="button" onclick={finish}>
          {done ? 'Mark revised' : 'Finish lesson'}
          <Icon name="check" />
        </button>
      </div>
    </article>

    <aside class="aside">
      {#if visual?.kind === '3d'}
        <Explainer id={visual.id} />
      {:else if visual?.kind === 'fig'}
        <Figure figure={visual.fig} compact />
      {/if}
      <div class="notes">
        <h3>Notes and questions</h3>
        <NotePanel {ref} {where} topic={id} bind:compose />
      </div>
    </aside>
  </div>
{/if}

{#snippet tools(section: StepId)}
  <div class="tools no-print">
    <button class="tbtn" type="button" onclick={() => note(section, 'note')}><Icon name="note" size={16} />Note</button>
    <button class="tbtn" type="button" onclick={() => note(section, 'question')}>
      <Icon name="help" size={16} />Ask
    </button>
    <button class="tbtn" type="button" onclick={() => copyLink(section)} aria-label="Copy link to this step">
      <Icon name={copied === section ? 'check' : 'link'} size={16} />
    </button>
  </div>
{/snippet}

<style>
  .lesson {
    display: grid;
    grid-template-columns: 190px minmax(0, 700px) minmax(280px, 1fr);
    gap: 56px;
  }
  .rail {
    position: sticky;
    top: calc(var(--top) + 24px);
    align-self: start;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .crumb {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 14px;
    font-weight: 600;
    margin-bottom: 4px;
  }
  .crumb:hover {
    color: var(--accent);
  }
  .count {
    font-size: 13px;
    margin-bottom: 14px;
  }
  .rs {
    display: flex;
    gap: 10px;
    align-items: center;
    padding: 8px 10px;
    border-radius: var(--r-sm);
    font-size: 14px;
    color: var(--muted);
    transition: background 0.15s;
  }
  .rs:hover {
    background: var(--surface);
  }
  .d {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--surface2);
  }
  .rs.done {
    color: var(--ink2);
  }
  .rs.done .d {
    background: var(--ink);
  }
  .rs.on {
    background: var(--surface);
    color: var(--ink);
    font-weight: 600;
  }
  .rs.on .d {
    background: var(--accent);
  }
  .time {
    font-size: 13px;
    margin-top: 16px;
  }
  .read h1 {
    font-size: 40px;
    margin: 6px 0 12px;
  }
  .sec {
    position: relative;
    padding-top: 44px;
    scroll-margin-top: calc(var(--top) + 8px);
  }
  .sec h2 {
    font-size: 26px;
    margin: 8px 0 14px;
  }
  .card + .card {
    margin-top: 40px;
  }
  .card h2 {
    font-size: 22px;
  }
  .card h2.first {
    font-size: 26px;
  }
  .key {
    font: 500 20px/1.4 var(--display);
    padding: 18px 22px;
    border-radius: var(--r);
    background: var(--accent-soft);
    margin: 6px 0 18px;
  }
  .story {
    background: var(--surface);
    border-radius: var(--r);
    padding: 24px 26px;
  }
  .story :global(p:last-child) {
    margin: 0;
  }
  .hint {
    font-size: 15px;
  }
  details {
    margin: 8px 0 14px;
  }
  summary {
    cursor: pointer;
    font-weight: 600;
    color: var(--accent);
  }
  .tools {
    position: absolute;
    top: 40px;
    right: 0;
    display: flex;
    gap: 2px;
    opacity: 0.4;
    transition: opacity 0.15s;
  }
  .sec:hover .tools,
  .tools:focus-within {
    opacity: 1;
  }
  .tbtn {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 13px;
    font-weight: 500;
    padding: 5px 10px;
    border-radius: 999px;
    color: var(--ink2);
  }
  .tbtn:hover {
    background: var(--surface);
  }
  .foot {
    display: flex;
    justify-content: space-between;
    margin-top: 56px;
  }
  .aside {
    position: sticky;
    top: calc(var(--top) + 24px);
    align-self: start;
    display: flex;
    flex-direction: column;
    gap: 20px;
    max-height: calc(100vh - var(--top) - 48px);
    overflow-y: auto;
    scrollbar-width: thin;
  }
  .notes h3 {
    font: 600 13px var(--text);
    color: var(--muted);
    margin-bottom: 10px;
  }
  @media (max-width: 1180px) {
    .lesson {
      grid-template-columns: minmax(0, 1fr) 300px;
      gap: 40px;
    }
    .rail {
      grid-column: 1 / -1;
      position: static;
      flex-direction: row;
      flex-wrap: wrap;
      align-items: center;
      gap: 4px;
    }
    .crumb,
    .count {
      margin: 0 10px 0 0;
    }
    .time {
      display: none;
    }
  }
  @media (max-width: 820px) {
    .lesson {
      grid-template-columns: minmax(0, 1fr);
    }
    .rail {
      flex-wrap: nowrap;
      overflow-x: auto;
      position: sticky;
      top: var(--top);
      background: var(--bg);
      z-index: 5;
      margin: 0 calc(-1 * var(--gutter));
      padding: 6px var(--gutter);
    }
    .rs {
      white-space: nowrap;
    }
    .count {
      display: none;
    }
    .read h1 {
      font-size: 30px;
    }
    .tools {
      position: static;
      opacity: 1;
      margin-bottom: -4px;
    }
    .aside {
      position: static;
      max-height: none;
    }
  }
</style>
