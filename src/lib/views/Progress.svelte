<script lang="ts">
  import { onMount } from 'svelte';
  import { questionIndex, topicList, stages, counts, loadTopic } from '$lib/content';
  import { progress, overallReadiness, PASSES, setPass } from '$lib/stores/progress';
  import { fmtPercent } from '$lib/ui/text';
  import Three from '$lib/ui/Three.svelte';

  let quizIds = $state<string[]>([]);

  onMount(() => {
    (async () => {
      const ids: string[] = [];
      for (const topic of topicList) {
        const loaded = await loadTopic(topic.id);
        if (loaded) ids.push(...loaded.quiz.map((card) => card.id));
      }
      quizIds = ids;
    })();
  });

  const ids = $derived(questionIndex.map((q) => q.id));
  const stats = $derived(overallReadiness(ids, quizIds));

  const byTopic = $derived.by(() => {
    const map = new Map<string, { known: number; total: number }>();
    for (const q of questionIndex) {
      const entry = map.get(q.topic) ?? { known: 0, total: 0 };
      entry.total += 1;
      if ($progress.known[q.id]) entry.known += 1;
      map.set(q.topic, entry);
    }
    return map;
  });

  const byStage = $derived.by(() =>
    stages.map((stage) => {
      let known = 0;
      let total = 0;
      for (const [id] of stage.skills) {
        const entry = byTopic.get(id);
        known += entry?.known ?? 0;
        total += entry?.total ?? 0;
      }
      return { stage, known, total, ratio: total ? known / total : 0 };
    }),
  );
</script>

<h1>Progress and mastery</h1>
<p class="lead">
  Readiness is a blend: 70% questions marked known, 30% quiz cards answered correctly. The orb fills as both improve.
</p>

<div class="top-line">
  <Three
    class="stage3d orb3d"
    label="Readiness orb"
    scene={(host, params) =>
      import('$lib/three/ReadinessOrb').then((mod) => mod.mount(host, params as { getRatio: () => number }))}
    params={{ getRatio: () => stats.overall }}
  >
    <p>{fmtPercent(stats.overall)} ready</p>
  </Three>

  <div class="figures">
    <div class="card">
      <h3>Questions</h3>
      <p class="big">{stats.questions.known}<span class="of">/{stats.questions.total}</span></p>
      <p class="muted">{stats.questions.review} marked for review · {fmtPercent(stats.questions.ratio)}</p>
      <div class="meter"><span style="width:{stats.questions.ratio * 100}%"></span></div>
    </div>
    <div class="card">
      <h3>Quiz</h3>
      <p class="big">{stats.quiz.seen}<span class="of">/{counts.quiz}</span></p>
      <p class="muted">
        {stats.quiz.missed} missed · answered correctly {Math.max(stats.quiz.seen - stats.quiz.missed, 0)}
      </p>
      <div class="meter"><span style="width:{stats.quiz.ratio * 100}%"></span></div>
    </div>
    <div class="card">
      <h3>Drills</h3>
      <p class="big">{stats.drills.done}</p>
      <p class="muted">Tick a drill on a skill page when you have actually done it.</p>
    </div>
  </div>
</div>

<h2>Walk depth</h2>
<div class="row">
  <div class="segmented" role="group" aria-label="Depth">
    {#each Object.entries(PASSES) as [id, pass] (id)}
      <button type="button" aria-pressed={$progress.pass === id} onclick={() => setPass(id as 'map' | 'core' | 'all')}>
        {pass.label}
      </button>
    {/each}
  </div>
  <span class="muted" style="font-size:13px">{PASSES[$progress.pass].note}</span>
</div>

<h2>By stage</h2>
<div class="tw">
  <table>
    <thead>
      <tr><th>Stage</th><th>Known</th><th style="width:40%">Progress</th></tr>
    </thead>
    <tbody>
      {#each byStage as row (row.stage.id)}
        <tr>
          <td><a href="#/stage/{row.stage.id}">{row.stage.number}. {row.stage.name}</a></td>
          <td>{row.known} / {row.total}</td>
          <td><div class="meter" style="margin:0"><span style="width:{row.ratio * 100}%"></span></div></td>
        </tr>
      {/each}
    </tbody>
  </table>
</div>

<h2>By skill</h2>
<div class="tw">
  <table>
    <thead>
      <tr><th>Skill</th><th>Questions</th><th>Tables</th><th>Quiz</th><th>Known</th></tr>
    </thead>
    <tbody>
      {#each topicList as topic (topic.id)}
        {@const entry = byTopic.get(topic.id)}
        <tr>
          <td><a href="#/skill/{topic.id}">{topic.name}</a></td>
          <td>{topic.counts.questions}</td>
          <td>{topic.counts.tables}</td>
          <td>{topic.counts.quiz}</td>
          <td>
            {entry?.known ?? 0} / {entry?.total ?? 0}
            <div class="meter" style="margin-top:4px">
              <span style="width:{((entry?.known ?? 0) / Math.max(entry?.total ?? 1, 1)) * 100}%"></span>
            </div>
          </td>
        </tr>
      {/each}
    </tbody>
  </table>
</div>

<p style="margin-top:24px">
  <a class="btn primary" href="#/done">Open the review queue</a>
  <a class="btn" href="#/quiz/missed">Practise missed cards ({stats.quiz.missed})</a>
</p>

<style>
  .top-line {
    display: grid;
    grid-template-columns: 260px minmax(0, 1fr);
    gap: 24px;
    align-items: start;
  }
  .figures {
    display: grid;
    gap: 12px;
    grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  }
  .big {
    font-size: 28px;
    margin: 4px 0;
    letter-spacing: -0.02em;
    font-variant-numeric: tabular-nums;
  }
  .of {
    font-size: 17px;
    color: var(--muted);
  }
  @media (max-width: 820px) {
    .top-line {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
