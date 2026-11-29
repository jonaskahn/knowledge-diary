<script lang="ts">
  import { loadCheckpoint, outlineSkill, type Checkpoint } from '$lib/learn';
  import type { Stage } from '$lib/content';
  import { study, finishLesson } from '$lib/stores/study';
  import { goto, skillHref } from '$lib/nav';
  import AnswerBox from '$lib/ui/AnswerBox.svelte';
  import NotePanel from '$lib/ui/NotePanel.svelte';
  import Icon from '$lib/ui/Icon.svelte';

  interface Props {
    id: string;
  }
  let { id }: Props = $props();

  let data = $state<{ stage: Stage; checkpoint: Checkpoint } | undefined>();
  let failed = $state(false);
  let filter = $state<string>('all');

  $effect(() => {
    let live = true;
    loadCheckpoint(id).then((d) => {
      if (!live) return;
      if (d) data = d;
      else failed = true;
    });
    return () => (live = false);
  });

  const items = $derived(data ? data.checkpoint.items.filter((i) => filter === 'all' || i.topic === filter) : []);
  const rated = $derived(data ? data.checkpoint.items.filter((i) => $study.rating[i.id]) : []);
  const missed = $derived(data ? data.checkpoint.items.filter((i) => $study.rating[i.id]?.r === 0) : []);

  function finish() {
    finishLesson(`cp:${id}`);
    goto('#/');
  }
</script>

{#if failed}
  <div class="page">
    <h1>Checkpoint not found</h1>
    <a class="btn" href="#/">Back to the path</a>
  </div>
{:else if !data}
  <div class="page"><p class="muted">Loading…</p></div>
{:else}
  {@const total = data.checkpoint.items.length}
  <div class="page cp">
    <div class="main">
      <a class="crumb" href="#/"><Icon name="back" size={14} /> Path</a>
      <div class="eyebrow">Stage {data.stage.number} · Checkpoint</div>
      <h1>{data.stage.name}</h1>
      <p class="lede">
        {total} exercises across this stage. Write your answer first, then compare with the sample answer.
      </p>

      <div class="filters">
        <button type="button" class:on={filter === 'all'} onclick={() => (filter = 'all')}>All</button>
        {#each data.stage.skills as [sid, name] (sid)}
          <button type="button" class:on={filter === sid} onclick={() => (filter = sid)}>{name}</button>
        {/each}
      </div>

      {#each items as item, i (item.id)}
        <section class="ex" id={`cp-${item.id.replace(/[^a-z0-9-]/gi, '-')}`}>
          <div class="ex-top">
            <span class="tag" class:acc={!$study.rating[item.id]}>{i + 1} · {item.kind}</span>
            <a class="muted skill" href={skillHref(item.topic)}>{outlineSkill(item.topic).name}</a>
            {#if $study.rating[item.id]}
              <span class="tag ok">
                <Icon name="check" size={14} />{['Missed a lot', 'Mostly', 'Nailed it'][$study.rating[item.id].r]}
              </span>
            {/if}
          </div>
          <h3>{item.prompt}</h3>
          <AnswerBox id={item.id} sampleHtml={item.sampleHtml} why={item.why} />
        </section>
      {/each}

      <div class="foot">
        <button class="btn primary" type="button" onclick={finish}>Finish checkpoint <Icon name="check" /></button>
      </div>
    </div>

    <aside class="side">
      <div class="panel">
        <h3>Your progress</h3>
        <div class="big-num">{rated.length} / {total}</div>
        <div class="meter"><i style="width:{(rated.length / Math.max(1, total)) * 100}%"></i></div>
        <p class="muted small">
          Rate each one after you compare. "Missed a lot" brings that lesson back to your revise list sooner.
        </p>
        {#if missed.length}<p class="small"><b>{missed.length}</b> to practise again.</p>{/if}
      </div>
      <div class="panel">
        <h3>Skills in this stage</h3>
        <div class="row-list">
          {#each data.stage.skills as [sid, name] (sid)}
            {@const o = outlineSkill(sid)}
            <a href={skillHref(sid)}>
              <span>{name}</span><span class="tag">
                {o.lessons.filter((l) => $study.done[l.key]).length}/{o.lessons.length}
              </span>
            </a>
          {/each}
        </div>
      </div>
      <div>
        <h3 class="nh">Notes</h3>
        <NotePanel ref={`checkpoint:${id}`} where={`Checkpoint · ${data.stage.name}`} />
      </div>
    </aside>
  </div>
{/if}

<style>
  .cp {
    display: grid;
    grid-template-columns: minmax(0, 780px) minmax(280px, 1fr);
    gap: 56px;
  }
  .crumb {
    display: inline-flex;
    gap: 6px;
    align-items: center;
    font-size: 14px;
    font-weight: 600;
    margin-bottom: 18px;
  }
  h1 {
    font-size: 40px;
    margin: 6px 0 8px;
  }
  .lede {
    color: var(--ink2);
    font-size: 18px;
  }
  .filters {
    display: flex;
    gap: 4px;
    flex-wrap: wrap;
    margin: 20px 0 8px;
  }
  .filters button {
    padding: 6px 14px;
    border-radius: 999px;
    font-size: 14px;
    color: var(--muted);
    background: var(--surface);
  }
  .filters button.on {
    background: var(--ink);
    color: var(--bg);
  }
  .ex {
    background: var(--surface);
    border-radius: var(--r-lg);
    padding: 24px 26px;
    margin-top: 14px;
  }
  .ex-top {
    display: flex;
    gap: 10px;
    align-items: center;
    flex-wrap: wrap;
    margin-bottom: 10px;
  }
  .ex .tag {
    background: var(--bg);
  }
  .ex .tag.acc {
    background: var(--accent-soft);
  }
  .ex .tag.ok {
    background: var(--ok-soft);
  }
  .skill {
    font-size: 13px;
  }
  .ex h3 {
    font-size: 19px;
    line-height: 1.35;
    margin-bottom: 14px;
  }
  .ex :global(textarea) {
    background: var(--bg);
  }
  .ex :global(.sample) {
    background: var(--bg);
  }
  .ex :global(.self .btn) {
    background: var(--surface);
  }
  .foot {
    display: flex;
    justify-content: flex-end;
    margin-top: 40px;
  }
  .side {
    position: sticky;
    top: calc(var(--top) + 24px);
    align-self: start;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
  .side h3 {
    font: 600 13px var(--text);
    color: var(--muted);
    margin-bottom: 12px;
  }
  .side .meter {
    margin: 12px 0;
  }
  .small {
    font-size: 13px;
    margin: 0;
  }
  @media (max-width: 1000px) {
    .cp {
      grid-template-columns: minmax(0, 1fr);
    }
    .side {
      position: static;
    }
    h1 {
      font-size: 30px;
    }
  }
</style>
