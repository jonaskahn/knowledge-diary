<script lang="ts">
  import { outline, allLessonKeys } from '$lib/learn';
  import { study, isDue, dueList, openQuestions } from '$lib/stores/study';
  import { checkpointHref, keyHref, lessonHref, skillHref } from '$lib/nav';
  import Trail, { type Stop } from '$lib/ui/Trail.svelte';
  import Icon from '$lib/ui/Icon.svelte';

  const stages = outline();
  const all = allLessonKeys();
  const titleOf = new Map(all.map((l) => [l.key, l]));
  const skillName = new Map(stages.flatMap((s) => s.skills.map((k) => [k.id, k.name])));

  /** the lesson to continue: last opened if unfinished, else first unfinished */
  const next = $derived.by(() => {
    const s = $study;
    if (s.last && !s.done[s.last] && titleOf.has(s.last)) return titleOf.get(s.last)!;
    return all.find((l) => !s.done[l.key]);
  });
  const nextStage = $derived(
    next ? stages.find((s) => s.skills.some((k) => k.id === next.topic))?.stage.id : undefined,
  );

  let opened = $state<string[] | null>(null);
  const isOpen = (id: string) => (opened ? opened.includes(id) : id === nextStage);
  function toggle(id: string) {
    const base = opened ?? (nextStage ? [nextStage] : []);
    opened = base.includes(id) ? base.filter((x) => x !== id) : [...base, id];
  }

  const doneCount = $derived(all.filter((l) => $study.done[l.key]).length);
  const pct = $derived(Math.round((doneCount / all.length) * 100));
  const due = $derived(dueList($study).slice(0, 4));

  function stageStats(id: string) {
    const st = stages.find((s) => s.stage.id === id)!;
    const ls = st.skills.flatMap((k) => k.lessons);
    return { done: ls.filter((l) => $study.done[l.key]).length, total: ls.length };
  }

  function stopsFor(stageId: string, skillIndex: number): Stop[] {
    const st = stages.find((s) => s.stage.id === stageId)!;
    const skill = st.skills[skillIndex];
    const s = $study;
    const stops: Stop[] = skill.lessons.map((l) => {
      const done = !!s.done[l.key];
      const state: Stop['state'] = next?.key === l.key ? 'now' : done ? (isDue(l.key, s) ? 'due' : 'done') : 'todo';
      const sub =
        state === 'now'
          ? (s.step[l.key] ?? 0) > 0
            ? 'You are here · in progress'
            : 'Up next'
          : state === 'due'
            ? 'Time to revise'
            : done
              ? 'Done'
              : undefined;
      return { href: lessonHref(l.topic, l.index), title: l.title, sub, state, label: String(l.index + 1) };
    });
    if (skillIndex === st.skills.length - 1) {
      const cpDone = !!s.done[`cp:${stageId}`];
      stops.push({
        href: checkpointHref(stageId),
        title: `Checkpoint · ${st.stage.name}`,
        sub: cpDone ? 'Done · open to practise again' : 'Extra exercises with sample answers',
        state: cpDone ? 'cp-done' : 'cp',
      });
    }
    return stops;
  }
</script>

<div class="page home">
  <div class="main">
    {#if next}
      <a class="resume" href={lessonHref(next.topic, next.index)}>
        <div>
          <div class="eyebrow">Continue · {skillName.get(next.topic)}</div>
          <h1>{next.title}</h1>
          <div class="meta">
            <span>Lesson {next.index + 1}</span>
            {#if $study.step[next.key]}<span>Step {$study.step[next.key] + 1} of 5</span>{/if}
          </div>
        </div>
        <span class="btn primary">Continue <Icon name="arrow" /></span>
      </a>
    {:else}
      <div class="resume">
        <div>
          <div class="eyebrow">All lessons done</div>
          <h1>Now keep it fresh.</h1>
        </div>
        <a class="btn primary" href="#/revise">Revise</a>
      </div>
    {/if}

    <div class="stages">
      {#each stages as { stage, skills } (stage.id)}
        {@const st = stageStats(stage.id)}
        {@const open = isOpen(stage.id)}
        <section class="stage" class:open>
          <button class="fold" type="button" aria-expanded={open} onclick={() => toggle(stage.id)}>
            <span class="n mono">{String(stage.number).padStart(2, '0')}</span>
            <span class="name">
              <b>{stage.name}</b>
              {#if open}<small>{stage.job}</small>{/if}
            </span>
            <span class="r">
              <span class="muted">{st.done} / {st.total}</span>
              {#if st.done === st.total}<span class="ck"><Icon name="check" size={14} /></span>{/if}
              <span class="chev"><Icon name="down" size={16} /></span>
            </span>
          </button>
          {#if open}
            <div class="body">
              {#each skills as skill, si (skill.id)}
                <div class="skill">
                  <a class="skill-h" href={skillHref(skill.id)}>
                    <span class="eyebrow dim">Skill</span>
                    <b>{skill.name}</b>
                    <span class="muted">
                      {skill.lessons.filter((l) => $study.done[l.key]).length}/{skill.lessons.length} · Toolbox <Icon
                        name="chevron"
                        size={14}
                      />
                    </span>
                  </a>
                  <Trail stops={stopsFor(stage.id, si)} />
                </div>
              {/each}
            </div>
          {/if}
        </section>
      {/each}
    </div>
  </div>

  <aside class="side">
    <div>
      <h3>Overall</h3>
      <div class="big-num">{pct}%</div>
      <div class="meter"><i style="width:{pct}%"></i></div>
      <p class="muted small">{doneCount} of {all.length} lessons · {stages.length} stages</p>
    </div>
    <div>
      <h3><Icon name="redo" /> Due to revise</h3>
      {#if due.length}
        <div class="row-list">
          {#each due as d (d.lesson)}
            <a href={keyHref(d.lesson)}>
              <span>{titleOf.get(d.lesson)?.title ?? d.lesson}</span><span class="tag">{d.days}d</span>
            </a>
          {/each}
        </div>
      {:else}
        <p class="muted small">Nothing due. Finished lessons come back here after a while.</p>
      {/if}
    </div>
    <div>
      <h3>
        <Icon name="help" /> Open questions {#if $openQuestions.length}<span class="tag acc">
            {$openQuestions.length}
          </span>{/if}
      </h3>
      {#if $openQuestions.length}
        <div class="row-list">
          {#each $openQuestions.slice(0, 4) as q (q.id)}<a href="#/notes"><span>{q.text}</span></a>{/each}
        </div>
      {:else}
        <p class="muted small">Ask a question on any lesson. It waits here until you answer it.</p>
      {/if}
    </div>
  </aside>
</div>

<style>
  .home {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 320px;
    gap: 56px;
  }
  .resume {
    background: var(--surface);
    border-radius: 24px;
    padding: 32px;
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 24px;
    align-items: end;
    transition: background 0.15s;
  }
  a.resume:hover {
    background: var(--surface2);
  }
  .resume h1 {
    font-size: 32px;
    margin: 8px 0 6px;
  }
  .meta {
    display: flex;
    gap: 16px;
    color: var(--muted);
    font-size: 14px;
  }
  .stages {
    margin-top: 32px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .fold {
    display: flex;
    align-items: center;
    gap: 14px;
    width: 100%;
    padding: 16px 20px;
    border-radius: var(--r);
    background: var(--surface);
    text-align: left;
    transition: background 0.15s;
  }
  .fold:hover {
    background: var(--surface2);
  }
  .open .fold {
    background: transparent;
    padding-left: 0;
  }
  .n {
    font-size: 13px;
    color: var(--muted);
    width: 24px;
  }
  .name b {
    display: block;
    font: 600 17px var(--display);
  }
  .open .name b {
    font-size: 26px;
  }
  .name small {
    display: block;
    color: var(--muted);
    font-size: 14px;
    margin-top: 2px;
  }
  .r {
    white-space: nowrap;
    margin-left: auto;
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 13px;
  }
  .ck {
    width: 22px;
    height: 22px;
    border-radius: 50%;
    background: var(--ink);
    color: var(--bg);
    display: grid;
    place-items: center;
  }
  .chev {
    color: var(--muted);
    transition: transform 0.2s;
  }
  .open .chev {
    transform: rotate(180deg);
  }
  .body {
    padding: 8px 0 24px;
    animation: fade-in 0.25s ease;
  }
  .skill + .skill {
    margin-top: 40px;
  }
  .skill-h {
    display: flex;
    align-items: baseline;
    gap: 12px;
    flex-wrap: wrap;
    margin: 12px 0 18px;
  }
  .skill-h b {
    font: 600 19px var(--display);
  }
  .skill-h .muted {
    margin-left: auto;
    font-size: 13px;
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }
  .skill-h:hover b {
    color: var(--accent);
  }
  .side {
    display: flex;
    flex-direction: column;
    gap: 32px;
    position: sticky;
    top: calc(var(--top) + 24px);
    align-self: start;
  }
  .side h3 {
    font-size: 15px;
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 10px;
  }
  .side .meter {
    margin: 12px 0 8px;
  }
  .small {
    font-size: 13px;
    margin: 0;
  }
  @media (max-width: 1100px) {
    .home {
      grid-template-columns: minmax(0, 1fr) 260px;
      gap: 32px;
    }
  }
  @media (max-width: 820px) {
    .home {
      grid-template-columns: minmax(0, 1fr);
    }
    .side {
      position: static;
    }
    .resume {
      grid-template-columns: minmax(0, 1fr);
      padding: 24px;
    }
    .resume h1 {
      font-size: 24px;
    }
  }
</style>
