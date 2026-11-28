<script lang="ts">
  /**
   * Lazy 3D host.
   *
   * `three` is large and most visits never need it, so the module is fetched by an
   * IntersectionObserver just before this canvas becomes visible. Mount / limits /
   * dispose live in `$lib/three/runtime`.
   */
  import { onMount } from 'svelte';
  import type { Mounted } from '$lib/three/runtime';

  import type { Snippet } from 'svelte';

  interface Props {
    scene: (host: HTMLElement, params: unknown) => Promise<Mounted>;
    params?: unknown;
    class?: string;
    label: string;
    hint?: string;
    legend?: { id: string; label: string; color: string }[];
    eager?: boolean;
    children?: Snippet;
  }

  let { scene, params, class: cls = 'stage3d', label, hint, legend, eager = false, children }: Props = $props();

  let host: HTMLDivElement;
  let ready = $state(false);
  let failed = $state(false);

  onMount(() => {
    if (!host) return;
    let cancelled = false;
    let mounted: Mounted | null = null;
    let observer: IntersectionObserver | undefined;

    async function start() {
      if (cancelled || mounted || failed) return;
      try {
        const instance = await scene(host, params);
        if (cancelled) {
          instance.dispose();
          return;
        }
        mounted = instance;
        ready = true;
      } catch (error) {
        failed = true;
        console.error('3D scene failed; the text version stays visible', error);
      }
    }

    if (eager) void start();
    else {
      observer = new IntersectionObserver(
        (entries) => {
          if (!entries.some((entry) => entry.isIntersecting)) return;
          observer?.disconnect();
          void start();
        },
        { rootMargin: '220px' },
      );
      observer.observe(host);
    }

    return () => {
      cancelled = true;
      observer?.disconnect();
      mounted?.dispose();
      mounted = null;
    };
  });
</script>

<div class={cls} bind:this={host} role="img" aria-label={label}>
  {#if ready && hint}<span class="hint">{hint}</span>{/if}
  {#if ready && legend}
    <div class="legend">
      {#each legend as item (item.id)}
        <span><i style="background:{item.color}"></i>{item.label}</span>
      {/each}
    </div>
  {/if}
  {#if failed}
    <div class="fallback">
      <p><strong>{label}</strong></p>
      {@render children?.()}
    </div>
  {/if}
</div>
