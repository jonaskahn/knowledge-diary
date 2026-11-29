<script lang="ts">
  /**
   * Step-through 3D explainer. Only used where motion shows a mechanism that a
   * still picture cannot (event loop, HNSW hops, outbox, saga…). `three` is a
   * lazy chunk; the numbered step list is the text fallback.
   */
  import Three from './Three.svelte';
  import type { ExplainerSpec } from '$lib/three/explainer-types';

  interface Props {
    id: string;
  }
  let { id }: Props = $props();

  let spec = $state<ExplainerSpec | undefined>();
  let at = $state({ at: 0 });

  $effect(() => {
    let live = true;
    import('$lib/three/Explainer').then((mod) => {
      if (live) spec = mod.explainerById(id);
    });
    return () => (live = false);
  });

  function go(d: number) {
    if (!spec) return;
    at = { at: Math.max(0, Math.min(spec.steps.length - 1, at.at + d)) };
  }
</script>

{#if spec}
  <div class="ex">
    <h3>See it move</h3>
    <p class="title">{spec.title}</p>
    <Three
      class="stage3d"
      label={spec.title}
      scene={(host, params) =>
        import('$lib/three/Explainer').then((mod) =>
          mod.mount(host, params as { spec: ExplainerSpec; state: { at: number } }),
        )}
      params={{ spec, state: at }}
    >
      <ol>
        {#each spec.steps as s (s.title)}<li>{s.title}</li>{/each}
      </ol>
    </Three>
    <div class="step">
      <span class="n mono">{at.at + 1}/{spec.steps.length}</span>
      <div>
        <b>{spec.steps[at.at].title}</b>
        <p>{spec.steps[at.at].body}</p>
      </div>
    </div>
    <div class="nav">
      <button class="btn small" type="button" onclick={() => go(-1)} disabled={at.at === 0}>Back</button>
      <button class="btn small primary" type="button" onclick={() => go(1)} disabled={at.at === spec.steps.length - 1}>
        Next step
      </button>
    </div>
  </div>
{/if}

<style>
  .ex {
    background: var(--surface);
    border-radius: var(--r-lg);
    padding: 20px;
  }
  h3 {
    font: 600 13px var(--text);
    color: var(--muted);
  }
  .title {
    font: 600 16px/1.3 var(--display);
    margin: 4px 0 12px;
  }
  .ex :global(.stage3d) {
    height: 260px;
    border-radius: var(--r);
    background: var(--bg);
    overflow: hidden;
    position: relative;
  }
  .ex :global(.stage3d canvas) {
    display: block;
    width: 100% !important;
    height: 100% !important;
  }
  .ex :global(.hint),
  .ex :global(.legend) {
    display: none;
  }
  .step {
    display: flex;
    gap: 12px;
    margin-top: 14px;
    font-size: 14px;
  }
  .n {
    font-size: 12px;
    color: var(--accent);
    padding-top: 2px;
  }
  .step b {
    font-family: var(--display);
  }
  .step p {
    margin: 2px 0 0;
    color: var(--ink2);
  }
  .nav {
    display: flex;
    gap: 6px;
    justify-content: flex-end;
    margin-top: 12px;
  }
</style>
