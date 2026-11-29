<script lang="ts">
  import { loadSkill, type LoadedSkill } from '$lib/learn';
  import { glossaryOf, questionGroups, stageForTopic } from '$lib/content';
  import { study, isDue } from '$lib/stores/study';
  import { TOOLS, TOOL_LABEL, checkpointHref, lessonHref, skillHref, type Tool } from '$lib/nav';
  import Trail, { type Stop } from '$lib/ui/Trail.svelte';
  import NotePanel from '$lib/ui/NotePanel.svelte';
  import Figure from '$lib/ui/Figure.svelte';
  import Icon from '$lib/ui/Icon.svelte';

  interface Props {
    id: string;
    tool?: Tool;
  }
  let { id, tool }: Props = $props();

  let skill = $state<LoadedSkill | undefined>();
  let failed = $state(false);
  let openQ = $state<string | null>(null);
  const current = $derived<Tool>(tool ?? 'glossary');
  const stage = $derived(stageForTopic(id));

  $effect(() => {
    let live = true;
    loadSkill(id).then((s) => {
      if (!live) return;
      if (s) skill = s;
      else failed = true;
    });
    return () => (live = false);
  });

  $effect(() => {
    if (tool) requestAnimationFrame(() => document.getElementById('toolbox')?.scrollIntoView({ block: 'start' }));
  });

  const stops = $derived.by<Stop[]>(() => {
    if (!skill) return [];
    const s = $study;
    const lastHere =
      s.last && s.last.startsWith(`${id}/`) && !s.done[s.last]
        ? skill.lessons.find((l) => l.key === s.last)
        : undefined;
    const firstOpen = lastHere ?? skill.lessons.find((l) => !s.done[l.key]);
    const out: Stop[] = skill.lessons.map((l) => {
      const done = !!s.done[l.key];
      const state: Stop['state'] =
        firstOpen?.key === l.key ? 'now' : done ? (isDue(l.key, s) ? 'due' : 'done') : 'todo';
      return {
        href: lessonHref(id, l.index),
        title: l.title,
        sub: `${l.minutes} min${state === 'due' ? ' · time to revise' : done ? ' · done' : ''}`,
        state,
        label: String(l.index + 1),
      };
    });
    if (stage) {
      const cpDone = !!s.done[`cp:${stage.id}`];
      out.push({
        href: checkpointHref(stage.id),
        title: `Checkpoint · ${stage.name}`,
        sub: 'Covers every skill in this stage',
        state: cpDone ? 'cp-done' : 'cp',
      });
    }
    return out;
  });

  const glossary = $derived(skill ? glossaryOf(skill.topic, skill.overlay) : []);
  const lessonOfQ = $derived(
    new Map(
      skill?.lessons.flatMap((l) => [...l.questionIds, ...l.learn.map((c) => c.id)].map((q) => [q, l.index])) ?? [],
    ),
  );
</script>

{#if failed}
  <div class="page">
    <h1>Skill not found</h1>
    <a class="btn" href="#/">Back to the path</a>
  </div>
{:else if !skill}
  <div class="page"><p class="muted">Loading…</p></div>
{:else}
  {@const t = skill.topic}
  <div class="page skill">
    <div class="left">
      <a class="crumb" href="#/"><Icon name="back" size={14} /> Path</a>
      <div class="eyebrow">{stage?.name}</div>
      <h1>{t.name}</h1>
      <p class="lede">{t.role}</p>
      <p class="muted small">
        {skill.lessons.length} lessons · {t.questions.length} questions · {t.quiz.length} quiz cards
      </p>
      {#if t.cv}<p class="cv tag">{t.cv}</p>{/if}
      <div class="trail-wrap"><Trail {stops} swing={60} /></div>
      <div class="notes">
        <h3>Notes on this skill</h3>
        <NotePanel ref={`skill:${id}`} where={t.name} topic={id} />
      </div>
    </div>

    <div class="right" id="toolbox">
      <div class="eyebrow dim">Toolbox</div>
      <div class="ttabs" role="tablist">
        {#each TOOLS as k (k)}
          <a role="tab" aria-selected={current === k} href={skillHref(id, k)} class:on={current === k}>
            {TOOL_LABEL[k]}
          </a>
        {/each}
      </div>

      {#if current === 'glossary'}
        {#if glossary.length}
          <dl class="gl">
            {#each glossary as g (g.term)}
              <div>
                <dt>{g.term}</dt>
                <dd>
                  {g.def}{#if g.why}<span class="muted"> — {g.why}</span>{/if}
                </dd>
              </div>
            {/each}
          </dl>
        {:else}<p class="muted">No glossary for this skill yet.</p>{/if}
      {:else if current === 'cheat'}
        {#each t.compareTables as table (table.heading)}
          <h3 class="th">{table.heading}</h3>
          <div class="prose">{@html table.html}</div>
        {/each}
        {#each t.figures as fig (fig.label)}<div class="fig"><Figure figure={fig} /></div>{/each}
        {#if skill.overlay?.pitch60}
          <div class="say"><b>Your 60-second answer</b>{skill.overlay.pitch60}</div>
        {/if}
      {:else if current === 'pitfalls'}
        {#each t.pitfalls as p (p.symptom)}
          <div class="pit">
            <span>Symptom</span>
            <div>{p.symptom}</div>
            {#if p.cause}<span>Cause</span>
              <div>{p.cause}</div>{/if}
            {#if p.detect}<span>Detect</span>
              <div>{p.detect}</div>{/if}
            {#if p.fix}<span>Fix</span>
              <div>{p.fix}</div>{/if}
          </div>
        {/each}
        {#if t.drills.length}
          <h3 class="th">Drills</h3>
          <ul class="drills">
            {#each t.drills as d (d.body)}<li>{d.body}</li>{/each}
          </ul>
        {/if}
      {:else if current === 'questions'}
        {#each questionGroups(t) as group (group.id)}
          <h3 class="th">{group.label}</h3>
          {#each group.questions as q (q.id)}
            <div class="qa" class:open={openQ === q.id}>
              <button
                type="button"
                onclick={() => (openQ = openQ === q.id ? null : q.id)}
                aria-expanded={openQ === q.id}
              >
                <span>{q.text}</span><Icon name="down" size={16} />
              </button>
              {#if openQ === q.id}
                <div class="ans prose">
                  {@html q.answerHtml}{@html q.say}
                  {#if lessonOfQ.has(q.id)}
                    <a class="btn small" href={lessonHref(id, lessonOfQ.get(q.id)!)}>
                      Open in lesson {lessonOfQ.get(q.id)! + 1}
                    </a>
                  {/if}
                </div>
              {/if}
            </div>
          {/each}
        {/each}
        {#if skill.overlay?.probes?.length}
          <h3 class="th">Likely follow-ups</h3>
          <ul class="drills">
            {#each skill.overlay.probes as p (p.q)}<li><b>{p.q}</b><br /><span class="muted">{p.why}</span></li>{/each}
          </ul>
        {/if}
      {:else if current === 'refs'}
        {#if skill.overlay?.refs?.length}
          <ul class="refs">
            {#each skill.overlay.refs as r (r.id)}
              <li>
                <a href={r.url} target="_blank" rel="noopener noreferrer">{r.title}</a>{#if r.as_of}<span class="muted">
                    · {r.as_of}
                  </span>{/if}
              </li>
            {/each}
          </ul>
        {:else}<p class="muted">No references yet.</p>{/if}
        {#if t.numbers.length}
          <h3 class="th">Numbers to remember</h3>
          <ul class="drills">
            {#each t.numbers as num (num.claim)}<li>
                {num.claim}{#if !num.ref}<span class="tag">unverified</span>{/if}
              </li>{/each}
          </ul>
        {/if}
      {/if}
    </div>
  </div>
{/if}

<style>
  .skill {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr);
    gap: 64px;
  }
  .left {
    align-self: start;
  }
  .crumb {
    display: inline-flex;
    gap: 6px;
    align-items: center;
    font-size: 14px;
    font-weight: 600;
    margin-bottom: 18px;
  }
  .crumb:hover {
    color: var(--accent);
  }
  h1 {
    font-size: 40px;
    margin: 6px 0 8px;
  }
  .lede {
    font-size: 19px;
    color: var(--ink2);
  }
  .small {
    font-size: 14px;
  }
  .cv {
    white-space: normal;
  }
  .trail-wrap {
    margin: 36px 0 48px;
  }
  .notes h3 {
    font: 600 13px var(--text);
    color: var(--muted);
    margin-bottom: 10px;
  }
  .right {
    scroll-margin-top: calc(var(--top) + 16px);
  }
  .ttabs {
    display: flex;
    gap: 4px;
    flex-wrap: wrap;
    margin: 8px 0 24px;
    position: sticky;
    top: var(--top);
    background: var(--bg);
    padding: 8px 0;
    z-index: 2;
  }
  .ttabs a {
    padding: 7px 14px;
    border-radius: 999px;
    font-size: 14px;
    font-weight: 500;
    color: var(--muted);
    background: var(--surface);
  }
  .ttabs a.on {
    background: var(--ink);
    color: var(--bg);
  }
  .gl {
    margin: 0;
  }
  .gl div {
    padding: 14px 0;
  }
  .gl div + div {
    box-shadow: 0 -1px 0 var(--surface2);
  }
  dt {
    font: 600 16px var(--display);
  }
  dd {
    margin: 2px 0 0;
    color: var(--ink2);
    font-size: 15px;
  }
  .th {
    font-size: 18px;
    margin: 28px 0 10px;
  }
  .th:first-child {
    margin-top: 0;
  }
  .fig {
    margin-top: 16px;
  }
  .pit {
    background: var(--surface);
    border-radius: var(--r);
    padding: 18px 20px;
    margin-bottom: 8px;
    display: grid;
    grid-template-columns: 76px 1fr;
    gap: 6px 14px;
    font-size: 15px;
  }
  .pit span {
    color: var(--muted);
    font-size: 13px;
    font-weight: 600;
  }
  .drills {
    padding-left: 20px;
  }
  .drills li {
    margin: 8px 0;
  }
  .qa {
    border-radius: var(--r-sm);
    margin-bottom: 4px;
  }
  .qa button {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    width: 100%;
    text-align: left;
    padding: 12px 14px;
    border-radius: var(--r-sm);
    font-weight: 500;
  }
  .qa button:hover,
  .qa.open button {
    background: var(--surface);
  }
  .ans {
    padding: 14px 14px 18px;
    animation: fade-in 0.2s ease;
  }
  .ans .btn {
    margin-top: 12px;
  }
  .refs li {
    margin: 8px 0;
  }
  .refs a {
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  @media (max-width: 1000px) {
    .skill {
      grid-template-columns: minmax(0, 1fr);
      gap: 32px;
    }
    h1 {
      font-size: 32px;
    }
  }
</style>
