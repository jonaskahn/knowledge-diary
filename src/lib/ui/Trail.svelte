<script lang="ts" module>
  export interface Stop {
    href: string;
    title: string;
    sub?: string;
    state: 'done' | 'now' | 'due' | 'todo' | 'cp' | 'cp-done';
    label?: string;
  }
</script>

<script lang="ts">
  /**
   * The learning path: round stops on one centred line that swings gently left
   * and right. Done part of the line is solid, the rest is dotted. Labels sit
   * on the open side so they never cover the line.
   */
  import { onMount } from 'svelte';
  import Icon from './Icon.svelte';

  interface Props {
    stops: Stop[];
    /** swing in px at full width */
    swing?: number;
  }

  let { stops, swing = 70 }: Props = $props();

  let host: HTMLDivElement;
  let width = $state(600);
  let solid = $state('');
  let dotted = $state('');

  const amp = $derived(Math.min(swing, Math.max(24, width / 9)));
  const offsets = $derived(stops.map((_, i) => Math.round(Math.sin(i * 1.15) * amp)));
  const progressAt = $derived.by(() => {
    const now = stops.findIndex((s) => s.state === 'now');
    if (now >= 0) return now;
    let last = -1;
    stops.forEach((s, i) => (s.state === 'done' || s.state === 'due' || s.state === 'cp-done') && (last = i));
    return last;
  });

  function draw() {
    if (!host) return;
    const box = host.getBoundingClientRect();
    const pts = [...host.querySelectorAll<HTMLElement>('.orb')].map((o) => {
      const r = o.getBoundingClientRect();
      return [r.left - box.left + r.width / 2, r.top - box.top + r.height / 2];
    });
    let a = '';
    let b = '';
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1];
      const [x1, y1] = pts[i];
      const my = (y0 + y1) / 2;
      const seg = `M${x0} ${y0}C${x0} ${my},${x1} ${my},${x1} ${y1}`;
      if (i <= progressAt) a += seg;
      else b += seg;
    }
    solid = a;
    dotted = b;
  }

  onMount(() => {
    const ro = new ResizeObserver(() => {
      width = host.clientWidth;
      requestAnimationFrame(draw);
    });
    ro.observe(host);
    return () => ro.disconnect();
  });

  $effect(() => {
    void stops;
    void offsets;
    requestAnimationFrame(draw);
  });

  const icon: Record<Stop['state'], string> = {
    done: 'check',
    now: 'play',
    due: 'redo',
    todo: '',
    cp: 'flag',
    'cp-done': 'flag',
  };
</script>

<div class="trail" bind:this={host}>
  <svg class="line" aria-hidden="true">
    <path d={dotted} class="dotted" />
    <path d={solid} class="solid" />
  </svg>
  <ol>
    {#each stops as stop, i (stop.href + i)}
      {@const flip = offsets[i] > 0}
      <li class="stop {stop.state}" class:flip style="--x:{offsets[i]}px">
        <a href={stop.href} aria-current={stop.state === 'now' ? 'step' : undefined}>
          <span class="orb">
            {#if icon[stop.state]}<Icon name={icon[stop.state]} size={stop.state === 'now' ? 28 : 24} />
            {:else}<span class="num">{stop.label ?? i + 1}</span>{/if}
          </span>
          <span class="lbl">
            <b>{stop.title}</b>
            {#if stop.sub}<small>{stop.sub}</small>{/if}
          </span>
        </a>
      </li>
    {/each}
  </ol>
</div>

<style>
  .trail {
    position: relative;
    padding: 8px 0;
  }
  .line {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    overflow: visible;
    pointer-events: none;
  }
  .line path {
    fill: none;
    stroke-width: 6;
    stroke-linecap: round;
  }
  .solid {
    stroke: var(--ink);
  }
  .dotted {
    stroke: var(--surface2);
    stroke-dasharray: 2 12;
  }
  ol {
    list-style: none;
    margin: 0;
    padding: 0;
    position: relative;
  }
  .stop {
    position: relative;
    height: 64px;
    margin-bottom: 32px;
  }
  .stop.now {
    height: 80px;
  }
  .stop:last-child {
    margin-bottom: 0;
  }
  a {
    display: block;
    height: 100%;
  }
  .orb {
    position: absolute;
    top: 0;
    left: calc(50% + var(--x));
    transform: translateX(-50%);
    width: 64px;
    height: 64px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    background: var(--surface2);
    color: var(--muted);
    box-shadow: inset 0 -5px 0 rgba(0, 0, 0, 0.08);
    transition: transform 0.15s;
    z-index: 1;
  }
  a:hover .orb {
    transform: translateX(-50%) scale(1.06);
  }
  .num {
    font: 600 17px var(--mono);
  }
  .done .orb {
    background: var(--ink);
    color: var(--bg);
  }
  .due .orb {
    background: var(--accent-soft);
    color: var(--accent);
  }
  .now .orb {
    width: 80px;
    height: 80px;
    background: var(--accent);
    color: #fff;
    box-shadow:
      inset 0 -6px 0 rgba(0, 0, 0, 0.15),
      0 0 0 8px var(--accent-soft);
  }
  .cp .orb,
  .cp-done .orb {
    border-radius: 22px;
    background: var(--ink);
    color: var(--bg);
  }
  .cp .orb {
    background: var(--surface2);
    color: var(--ink);
  }
  .lbl {
    position: absolute;
    top: 50%;
    transform: translateY(-50%);
    left: calc(50% + var(--x) + 50px);
    width: calc(50% - var(--x) - 60px);
    max-width: 320px;
  }
  .now .lbl {
    left: calc(50% + var(--x) + 58px);
  }
  .flip .lbl {
    left: auto;
    right: calc(50% - var(--x) + 50px);
    width: calc(50% + var(--x) - 60px);
    text-align: right;
  }
  .flip.now .lbl {
    right: calc(50% - var(--x) + 58px);
  }
  .lbl b {
    display: block;
    font: 600 16px/1.3 var(--display);
    letter-spacing: -0.01em;
  }
  .lbl small {
    display: block;
    font-size: 13px;
    color: var(--muted);
    margin-top: 2px;
  }
  .now .lbl small {
    color: var(--accent);
    font-weight: 600;
  }
  .todo .lbl b {
    color: var(--ink2);
  }
  @media (max-width: 520px) {
    .lbl b {
      font-size: 14px;
    }
  }
</style>
