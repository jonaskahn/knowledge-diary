<script lang="ts">
  import { counts, questionIndex, stages, topicList, zones } from '$lib/content';
  import { progress, PASSES, setPass } from '$lib/stores/progress';
  import { fmtPercent, plural } from '$lib/ui/text';
  import { goto } from '$lib/nav';
  import Three from '$lib/ui/Three.svelte';
  import { ZONE_COLORS } from '$lib/three/palette';

  const known = $derived(Object.keys($progress.known).length);
  const quizSeen = $derived(Object.keys($progress.quizSeen).length);
  const missed = $derived(Object.keys($progress.missed).length);
  const ratio = $derived(questionIndex.length ? known / questionIndex.length : 0);

  const topicStats = $derived.by(() => {
    const map = new Map<string, { known: number; total: number }>();
    for (const q of questionIndex) {
      const entry = map.get(q.topic) ?? { known: 0, total: 0 };
      entry.total += 1;
      if ($progress.known[q.id]) entry.known += 1;
      map.set(q.topic, entry);
    }
    return map;
  });

  const stageStats = $derived.by(() => {
    const map = new Map<string, { known: number; total: number; topics: number }>();
    for (const stage of stages) {
      let knownCount = 0;
      let total = 0;
      for (const [id] of stage.skills) {
        const stats = topicStats.get(id);
        knownCount += stats?.known ?? 0;
        total += stats?.total ?? 0;
      }
      map.set(stage.id, { known: knownCount, total, topics: stage.skills.length });
    }
    return map;
  });

  let storyAt = $state(-1);
  let playing = $state(false);
  let storyTimer: ReturnType<typeof setInterval> | undefined;

  const storyStage = $derived(storyAt >= 0 ? stages[storyAt] : null);

  function playStory() {
    playing = !playing;
    clearInterval(storyTimer);
    if (!playing) return;
    storyAt = 0;
    storyTimer = setInterval(() => {
      if (storyAt >= stages.length - 1) {
        playing = false;
        clearInterval(storyTimer);
        return;
      }
      storyAt += 1;
    }, 4200);
  }

  function nextStage() {
    playing = false;
    clearInterval(storyTimer);
    storyAt = Math.min(stageIndex() + 1, stages.length - 1);
  }

  function stageIndex() {
    return storyAt < 0 ? -1 : storyAt;
  }

  const legend = zones.map(([id, label]) => ({ id, label, color: ZONE_COLORS[id] ?? '#2f55c4' }));
</script>

<svelte:window />

<section class="hero">
  <div class="hero-copy">
    <p class="eyebrow">24 skills · {counts.questions} questions · {counts.quiz} quiz cards</p>
    <h1>One platform, from a web page to a trusted answer</h1>
    <p class="lead">
      Every skill placed where it works in one system. Start at the top, then zoom in: platform, stage, skill, study
      material, question. The 3D map below is the same map as the rail — click a node to open its stage.
    </p>
    <div class="row">
      <a class="btn primary" href="#/path">Follow the learning path</a>
      <a class="btn" href="#/skill/rag">Start with RAG</a>
      <a class="btn" href="#/session">Study session</a>
      <a class="btn ghost" href="#/done">Review queue ({missed})</a>
    </div>
    <div class="readout">
      <div>
        <span class="num">{fmtPercent(ratio)}</span>
        <span class="lbl">{known} of {questionIndex.length} questions known</span>
        <div class="meter"><span style="width:{ratio * 100}%"></span></div>
      </div>
      <div>
        <span class="num">{quizSeen}</span>
        <span class="lbl">of {counts.quiz} quiz cards seen</span>
        <div class="meter"><span style="width:{(quizSeen / Math.max(counts.quiz, 1)) * 100}%"></span></div>
      </div>
      <div>
        <span class="num">{counts.tables}</span>
        <span class="lbl">comparison tables</span>
        <a href="#/decisions" class="small-link">Decision index →</a>
      </div>
    </div>
  </div>

  <Three
    class="stage3d hero3d"
    label="Platform graph: ten stages grouped by zone"
    hint="click a node · drag to spin"
    {legend}
    scene={(host, params) =>
      import('$lib/three/PlatformGraph').then((mod) => mod.mount(host, params as { onPick: (id: string) => void }))}
    params={{ onPick: (stageId: string) => goto(`#/stage/${stageId}`) }}
  >
    <p>The ten stages, in order: {stages.map((s) => s.name).join(' → ')}.</p>
  </Three>
</section>

<section class="story" aria-label="Story of one change">
  <div class="row">
    <h2 style="margin:0">Story of one change</h2>
    <span class="spacer"></span>
    <button class="btn" type="button" onclick={playStory}>{playing ? 'Pause' : 'Play'}</button>
    <button class="btn" type="button" onclick={nextStage}>Next stage</button>
  </div>
  {#if storyStage}
    <div class="story-card">
      <p class="meta">{storyStage.number} / {stages.length} · {storyStage.zone}</p>
      <h3>{storyStage.name}</h3>
      <p>{storyStage.record}</p>
      <div class="row">
        <span class="chip">in: {storyStage.input}</span>
        <span class="chip">out: {storyStage.output}</span>
        <a class="btn small" href="#/stage/{storyStage.id}">Open stage</a>
      </div>
    </div>
  {:else}
    <p class="muted">
      The headphone example, stage by stage: a shop changes the price of a product and we follow the change through the
      whole platform. Press play, or step through it.
    </p>
  {/if}
</section>

{#each zones as [zoneId, zoneLabel] (zoneId)}
  <section class="zone">
    <h2>{zoneLabel}</h2>
    <div class="grid">
      {#each stages.filter((stage) => stage.zone === zoneId) as stage (stage.id)}
        {@const stats = stageStats.get(stage.id)}
        <a class="stage-card" href="#/stage/{stage.id}">
          <p class="num">{stage.number}</p>
          <h3>{stage.name}</h3>
          <p class="job">{stage.job}</p>
          <p class="meta">
            {plural(stage.skills.length, 'skill')} ·
            {#if stats && stats.total}
              {stats.known}/{stats.total}
            {:else}
              no questions
            {/if}
          </p>
          {#if stats && stats.total}
            <div class="meter"><span style="width:{(stats.known / stats.total) * 100}%"></span></div>
          {/if}
        </a>
      {/each}
    </div>
  </section>
{/each}

<section>
  <h2>What to do next</h2>
  <div class="grid">
    <a class="card link" href="#/progress">
      <h3>Progress and mastery</h3>
      <p>Per-skill completion, quiz accuracy and the review queue, on one page.</p>
    </a>
    <a class="card link" href="#/decisions">
      <h3>Decision index</h3>
      <p>Every “when would you choose X over Y” table, searchable across all 24 skills.</p>
    </a>
    <a class="card link" href="#/numbers">
      <h3>Numbers sheet</h3>
      <p>The figures worth quoting, each tied to the skill that explains it.</p>
    </a>
    <a class="card link" href="#/skill/evdeep/explainer">
      <h3>Interactive explainers</h3>
      <p>Outbox, sagas, HNSW, event loop, consistent hashing — step through them in 3D.</p>
    </a>
  </div>
</section>

<Three
  class="stage3d"
  label="Ambient field"
  scene={(host) => import('$lib/three/AmbientField').then((mod) => mod.mount(host))}
>
  <p>Ambient decoration only.</p>
</Three>

<style>
  .hero {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(320px, 520px);
    gap: 28px;
    align-items: start;
  }
  .eyebrow {
    font-size: 12px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--muted);
    margin: 0 0 6px;
  }
  .readout {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
    gap: 16px;
    margin-top: 22px;
    padding-top: 18px;
    border-top: 1px solid var(--line);
  }
  .readout .num {
    display: block;
    font-size: 26px;
    letter-spacing: -0.02em;
    font-variant-numeric: tabular-nums;
  }
  .readout .lbl {
    display: block;
    font-size: 12.5px;
    color: var(--muted);
  }
  .small-link {
    font-size: 12.5px;
  }
  .story {
    margin: 34px 0 8px;
  }
  .zone {
    margin-top: 30px;
  }
  .stage-card {
    display: block;
    text-decoration: none;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    padding: 13px 15px;
    background: var(--card);
    transition:
      border-color 0.16s,
      transform 0.16s var(--ease-enter);
  }
  .stage-card:hover {
    border-color: var(--action);
    transform: translateY(-1px);
  }
  .stage-card .num {
    font-size: 11.5px;
    color: var(--muted);
    margin: 0;
    font-variant-numeric: tabular-nums;
  }
  .stage-card h3 {
    margin: 2px 0 6px;
    font-size: 17px;
  }
  .stage-card .job {
    font-size: 13.5px;
    color: var(--muted);
    margin-bottom: 8px;
  }
  .stage-card .meta {
    font-size: 12px;
    color: var(--muted);
    margin: 0;
  }
  .card.link {
    display: block;
    text-decoration: none;
  }
  .card.link:hover {
    border-color: var(--action);
  }
  .card.link h3 {
    margin: 0 0 4px;
    font-size: 16px;
  }
  .card.link p {
    font-size: 13.5px;
    color: var(--muted);
    margin: 0;
  }
  @media (max-width: 960px) {
    .hero {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
