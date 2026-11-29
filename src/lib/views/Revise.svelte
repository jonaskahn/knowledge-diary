<script lang="ts">
  import { allLessonKeys, outlineSkill } from '$lib/learn';
  import { study, dueList, lessonRating } from '$lib/stores/study';
  import { keyHref } from '$lib/nav';
  import Icon from '$lib/ui/Icon.svelte';

  const lessons = new Map(allLessonKeys().map((l) => [l.key, l]));
  const due = $derived(dueList($study).filter((d) => lessons.has(d.lesson)));
  const weak = $derived(
    Object.keys($study.done)
      .filter((k) => lessons.has(k) && lessonRating(k, $study) === 0)
      .filter((k) => !due.some((d) => d.lesson === k)),
  );
  const RATING = ['Missed a lot', 'Mostly', 'Nailed it'];
</script>

<div class="page revise">
  <div class="page-head">
    <div class="eyebrow">Keep it fresh</div>
    <h1>Revise</h1>
    <p class="lede">
      Finished lessons come back after a while: 2 days if you missed a lot, 7 if you mostly knew it, 21 if you nailed
      it. Reading a lesson again and pressing <b>Mark revised</b> resets its clock.
    </p>
  </div>

  {#if due.length}
    <ol class="list">
      {#each due as d (d.lesson)}
        {@const l = lessons.get(d.lesson)!}
        {@const r = lessonRating(d.lesson, $study)}
        <li>
          <a href={keyHref(d.lesson)}>
            <span class="orb"><Icon name="redo" /></span>
            <span class="t">
              <b>{l.title}</b><small>
                {outlineSkill(l.topic).name} · finished {d.days} days ago{r !== undefined ? ` · ${RATING[r]}` : ''}
              </small>
            </span>
            <span class="btn small">Revise <Icon name="arrow" size={14} /></span>
          </a>
        </li>
      {/each}
    </ol>
  {:else}
    <div class="panel empty">
      <h3>Nothing to revise right now</h3>
      <p class="muted">Finish a few lessons and rate your answers. They will come back here at the right time.</p>
      <a class="btn primary" href="#/">Continue learning</a>
    </div>
  {/if}

  {#if weak.length}
    <h2 class="h2">Weak spots</h2>
    <p class="muted">You rated these "Missed a lot". You can revise them early.</p>
    <ol class="list">
      {#each weak as k (k)}
        {@const l = lessons.get(k)!}
        <li>
          <a href={keyHref(k)}>
            <span class="orb weak"><Icon name="flag" /></span><span class="t">
              <b>{l.title}</b><small>{outlineSkill(l.topic).name}</small>
            </span>
          </a>
        </li>
      {/each}
    </ol>
  {/if}
</div>

<style>
  .revise {
    max-width: 860px;
  }
  .list {
    list-style: none;
    padding: 0;
    margin: 28px 0 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .list a {
    display: flex;
    align-items: center;
    gap: 16px;
    padding: 14px 18px;
    background: var(--surface);
    border-radius: var(--r);
    transition: background 0.15s;
  }
  .list a:hover {
    background: var(--surface2);
  }
  .orb {
    width: 44px;
    height: 44px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    background: var(--accent-soft);
    color: var(--accent);
    flex: none;
  }
  .orb.weak {
    background: var(--bg);
  }
  .t {
    flex: 1;
  }
  .t b {
    display: block;
    font: 600 16px var(--display);
  }
  .t small {
    color: var(--muted);
    font-size: 13px;
  }
  .list .btn {
    background: var(--bg);
  }
  .empty {
    margin-top: 28px;
  }
  .h2 {
    margin-top: 48px;
    font-size: 22px;
  }
</style>
