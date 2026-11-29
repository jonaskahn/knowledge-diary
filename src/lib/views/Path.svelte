<script lang="ts">
  import { stages, topicList, questionIndex } from '$lib/content';
  import { progress } from '$lib/stores/progress';
  import { fmtPercent, plural } from '$lib/ui/text';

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

  function stageProgress(stageId: string) {
    const stage = stages.find((s) => s.id === stageId);
    if (!stage) return { known: 0, total: 0, ratio: 0 };
    let known = 0;
    let total = 0;
    for (const [id] of stage.skills) {
      const stats = byTopic.get(id);
      known += stats?.known ?? 0;
      total += stats?.total ?? 0;
    }
    return { known, total, ratio: total ? known / total : 0 };
  }

  /** A topic is "ready" when the skill before it in its stage is mostly done. */
  function ready(topicId: string): boolean {
    const stage = stages.find((s) => s.skills.some(([id]) => id === topicId));
    if (!stage) return true;
    const at = stage.skills.findIndex(([id]) => id === topicId);
    if (at <= 0) return true;
    const stats = byTopic.get(stage.skills[at - 1][0]);
    return Boolean(stats && stats.total > 0 && stats.known / stats.total > 0.6);
  }
</script>

<h1>Learning path</h1>
<p class="lead">
  The book's own order, with the dependency that matters inside each stage: finish the left skill before the next one
  starts. {stages.length} stages, {topicList.length} skills, {questionIndex.length} questions.
</p>

<ol class="path">
  {#each stages as stage (stage.id)}
    {@const stats = stageProgress(stage.id)}
    <li class="stage">
      <header>
        <span class="num">{stage.number}</span>
        <div>
          <h2><a href="#/stage/{stage.id}">{stage.name}</a></h2>
          <p class="muted">{stage.job}</p>
        </div>
        <span class="spacer"></span>
        <span class="pct">{fmtPercent(stats.ratio)}</span>
      </header>
      <div class="meter"><span style="width:{stats.ratio * 100}%"></span></div>

      <ol class="skills">
        {#each stage.skills as [id] (id)}
          {@const topic = topicList.find((t) => t.id === id)}
          {@const s = byTopic.get(id)}
          {#if topic}
            <li class:ready={ready(id)}>
              <a href="#/skill/{id}">
                <span class="name">{topic.name}</span>
                <span class="meta">
                  {plural(s?.total ?? 0, 'question')} · {topic.counts.tables} tables · {topic.counts.quiz} quiz
                </span>
                <span class="count">{s?.known ?? 0}/{s?.total ?? 0}</span>
              </a>
            </li>
          {/if}
        {/each}
      </ol>
    </li>
  {/each}
</ol>

<style>
  .path {
    list-style: none;
    padding: 0;
    max-width: none;
  }
  .stage {
    border: 1px solid var(--line);
    background: var(--card);
    border-radius: var(--radius-lg);
    padding: 14px 16px;
    margin: 14px 0;
  }
  .stage header {
    display: flex;
    gap: 12px;
    align-items: flex-start;
  }
  .stage .num {
    font-size: 12px;
    color: var(--muted);
    border: 1px solid var(--line-strong);
    border-radius: 7px;
    padding: 2px 7px;
    font-variant-numeric: tabular-nums;
  }
  .stage h2 {
    margin: 0;
    font-size: 18px;
  }
  .stage .muted {
    font-size: 13.5px;
    margin: 2px 0 0;
  }
  .pct {
    font-size: 15px;
    color: var(--muted);
    font-variant-numeric: tabular-nums;
  }
  .skills {
    list-style: none;
    padding: 0;
    margin: 12px 0 0;
  }
  .skills li {
    margin: 3px 0;
  }
  .skills a {
    display: grid;
    grid-template-columns: 1fr auto auto;
    gap: 10px;
    align-items: baseline;
    text-decoration: none;
    padding: 7px 9px;
    border-radius: 8px;
  }
  .skills a:hover {
    background: var(--hover);
  }
  .skills .name {
    font-size: 14.5px;
  }
  .skills li.ready .name::before {
    content: '';
    display: inline-block;
    width: 6px;
    height: 6px;
    margin-right: 7px;
    border-radius: 50%;
    background: var(--ok);
    vertical-align: middle;
  }
  .skills .meta {
    font-size: 12px;
    color: var(--muted);
  }
  .skills .count {
    font-size: 12.5px;
    color: var(--muted);
    font-variant-numeric: tabular-nums;
  }
  @media (max-width: 640px) {
    .skills a {
      grid-template-columns: 1fr;
    }
    .skills .meta {
      display: none;
    }
  }
</style>
