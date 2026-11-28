<script lang="ts">
  import Three from '$lib/ui/Three.svelte';
  import { parseDiagram } from '$lib/diagram-parse';
  import type { Figure } from '$lib/content';

  interface Props {
    figure: Figure;
    index: number;
  }

  let { figure, index }: Props = $props();

  let mode = $state<'2d' | '3d'>('2d');
  let step = { at: -1 };

  // Parsing is pure and cheap, so derive it rather than storing it.
  const model = $derived(parseDiagram(figure.svg));
  const convertible = $derived(model.nodes.length >= 2 && model.edges.length >= 1);
</script>

<figure class="fig">
  <div class="fig-head">
    <span>Figure {index + 1}</span>
    {#if convertible}
      <span class="spacer"></span>
      <div class="segmented" role="group" aria-label="Figure view">
        <button type="button" aria-pressed={mode === '2d'} onclick={() => (mode = '2d')}>Diagram</button>
        <button type="button" aria-pressed={mode === '3d'} onclick={() => (mode = '3d')}>3D</button>
      </div>
    {/if}
  </div>

  {#if mode === '2d' || !convertible}
    <div class="svgw">
      {@html figure.svg}
    </div>
  {:else}
    <Three
      class="stage3d fig-3d"
      label={figure.label || 'Three dimensional view of the figure'}
      hint={`${model.nodes.length} nodes · ${model.edges.length} links`}
      scene={(host, params) => import('$lib/three/DiagramScene').then((mod) => mod.mount(host, params as never))}
      params={{ model, step }}
    >
      <p>{figure.label}</p>
    </Three>
    <div class="row" style="margin-top:8px">
      <div class="step-dots" role="group" aria-label="Highlight a node">
        <button type="button" aria-current={step.at < 0 ? 'step' : undefined} onclick={() => (step.at = -1)}>
          all
        </button>
        {#each model.nodes as node, i (node.id)}
          <button
            type="button"
            title={node.label}
            aria-current={step.at === i ? 'step' : undefined}
            onclick={() => (step.at = i)}
          >
            {i + 1}
          </button>
        {/each}
      </div>
      {#if step.at >= 0 && model.nodes[step.at]}
        <span class="muted" style="font-size:13px">
          {model.nodes[step.at].label}{model.nodes[step.at].sub ? ` — ${model.nodes[step.at].sub}` : ''}
        </span>
      {/if}
    </div>
  {/if}

  {#if figure.caption}
    <figcaption>{figure.caption}</figcaption>
  {/if}
</figure>

<style>
  .fig-head {
    display: flex;
    gap: 8px;
    align-items: center;
    margin-bottom: 10px;
    font-size: 11.5px;
    color: var(--muted);
    letter-spacing: 0.06em;
    text-transform: uppercase;
  }
  figcaption {
    font-size: 13.5px;
    color: var(--muted);
    margin-top: 10px;
    max-width: 72ch;
  }
</style>
