/**
 * The single WebGL host for every scene in the app.
 *
 * One place enforces the budgets: one render loop, one IntersectionObserver, DPR
 * capped, paused when the tab is hidden, a single static frame when the user
 * prefers reduced motion, and disposal that actually releases GPU memory.
 */
import { Color, NoToneMapping, PerspectiveCamera, Scene, SRGBColorSpace, WebGLRenderer, type Object3D } from 'three';

export interface SceneHandle {
  scene: Scene;
  camera: PerspectiveCamera;
  renderer: WebGLRenderer;
}

export interface SceneBuild {
  root: Object3D;
  update?: (delta: number, elapsed: number) => void;
  /**
   * Called when the theme changes. Scenes read their palette once at build time,
   * so without this a Paper/Night toggle would leave stale colours behind.
   */
  retint?: () => void;
  /** Remove DOM listeners a scene attached to its host. */
  teardown?: () => void;
  /**
   * Re-fit the camera after the host changed size. Scenes that frame their
   * content (all of them, via `framing.ts`) must implement this: at mount time an
   * off-screen host can measure 0×0, and framing against that aspect crops the
   * scene forever.
   */
  refit?: () => void;
}

export interface Mounted {
  dispose(): void;
  resize(): void;
  invalidate(): void;
  paused: boolean;
}

export interface MountOptions {
  /** draw one frame per interaction instead of running a loop */
  static?: boolean;
  antialias?: boolean;
  maxDpr?: number;
  cameraDistance?: number;
}

export function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function webglAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

const noop: Mounted = { dispose() {}, resize() {}, invalidate() {}, paused: true };

export function mount3D(
  host: HTMLElement,
  build: (handle: SceneHandle) => SceneBuild,
  options: MountOptions = {},
): Mounted {
  const { static: staticMode = false, antialias = false, maxDpr = 1.5 } = options;

  if (!webglAvailable()) return noop;

  const scene = new Scene();
  const camera = new PerspectiveCamera(42, 1, 0.1, 200);

  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ antialias, alpha: true, powerPreference: 'low-power', stencil: false });
  } catch {
    return noop;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
  // No tone mapping: a material set to `--action` must render as that exact
  // colour, otherwise every scene drifts away from the CSS around it.
  renderer.toneMapping = NoToneMapping;
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  host.appendChild(renderer.domElement);

  let width = host.clientWidth || 640;
  let height = host.clientHeight || 360;

  function sizeTo(w: number, h: number) {
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    camera.aspect = w / Math.max(h, 1);
    camera.updateProjectionMatrix();
  }

  sizeTo(width, height);

  const built = build({ scene, camera, renderer });
  scene.add(built.root);

  const reduced = prefersReducedMotion();
  let visible = false;
  let elapsed = 0;
  let last = 0;
  let raf = 0;
  let disposed = false;

  const mounted: Mounted = {
    paused: false,
    dispose,
    resize,
    invalidate() {
      draw(0, elapsed);
    },
  };

  function draw(delta: number, time: number) {
    if (disposed) return;
    built.update?.(delta, time);
    renderer.render(scene, camera);
  }

  function loop(now: number) {
    raf = 0;
    if (disposed || !visible || mounted.paused) return;
    const delta = last ? Math.min((now - last) / 1000, 0.05) : 0;
    last = now;
    elapsed += delta;
    draw(delta, elapsed);
    if (!staticMode) raf = requestAnimationFrame(loop);
  }

  function kick() {
    if (!raf && !disposed) raf = requestAnimationFrame(loop);
  }

  // theme switches are rare, so re-reading the palette beat duplicating every
  // material and light in the runtime
  const themeTarget = document.documentElement;
  const themeObserver =
    typeof MutationObserver === 'function'
      ? new MutationObserver(() => {
          built.retint?.();
          draw(0, elapsed);
        })
      : null;
  themeObserver?.observe(themeTarget, { attributes: true, attributeFilter: ['data-theme', 'data-accent'] });

  const io = new IntersectionObserver(
    (entries) => {
      visible = entries.some((entry) => entry.isIntersecting);
      if (visible) kick();
    },
    { rootMargin: '160px' },
  );
  io.observe(host);

  function onVisibility() {
    mounted.paused = document.hidden;
    if (!document.hidden) kick();
  }
  document.addEventListener('visibilitychange', onVisibility);

  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => resize()) : null;
  ro?.observe(host);

  function resize() {
    const w = host.clientWidth || width;
    const h = host.clientHeight || height;
    if (w === width && h === height) return;
    width = w;
    height = h;
    sizeTo(w, h);
    built.refit?.();
    draw(0, elapsed);
  }

  draw(0, 0);
  // the first clientWidth/Height can be 0 for a host inside a not-yet-measured
  // grid, so re-fit once the browser has laid the page out
  requestAnimationFrame(() => {
    if (disposed) return;
    built.refit?.();
    draw(0, elapsed);
  });
  if (reduced) {
    mounted.paused = true;
  } else if (!staticMode) {
    kick();
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    if (raf) cancelAnimationFrame(raf);
    io.disconnect();
    themeObserver?.disconnect();
    ro?.disconnect();
    built.teardown?.();
    document.removeEventListener('visibilitychange', onVisibility);
    scene.traverse((object) => {
      const anyObject = object as Object3D & {
        geometry?: { dispose(): void };
        material?: { dispose(): void } | { dispose(): void }[];
      };
      anyObject.geometry?.dispose?.();
      const material = anyObject.material;
      if (Array.isArray(material)) material.forEach((m) => m.dispose());
      else material?.dispose?.();
    });
    renderer.dispose();
    renderer.domElement.remove();
  }

  return mounted;
}

/** Colours read from CSS custom properties, so 3D always matches the theme. */
export function themeColors() {
  const style = getComputedStyle(document.documentElement);
  const read = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback;
  return {
    ink: read('--ink', '#17171a'),
    muted: read('--muted', '#5a5a66'),
    action: read('--action', '#21409a'),
    onAction: read('--on-action', '#ffffff'),
    stage: read('--stage', '#f3f4f7'),
    ground: read('--ground', '#ffffff'),
    card: read('--card', '#ffffff'),
    line: read('--line-strong', 'rgba(23,23,26,0.34)'),
    ok: read('--ok', '#1c6847'),
    warn: read('--warn', '#8a5a00'),
    bad: read('--bad', '#a4321f'),
    night: document.documentElement.dataset.theme === 'night',
  };
}

/**
 * Scene material set derived from the theme.
 *
 * Surfaces are the theme's own card/stage colours; only the accent and the
 * status colours are saturated, so a scene reads like the page it sits in
 * instead of like a dark cut-out.
 */
export function theme3d() {
  const colors = themeColors();
  const night = colors.night;
  return {
    ...colors,
    surface: cssColor(night ? '#3a3a41' : colors.card, night ? 0x3a3a41 : 0xffffff),
    surfaceAlt: cssColor(night ? '#2e2e34' : colors.stage, night ? 0x2e2e34 : 0xf3f4f7),
    edge: cssColor(night ? 'rgba(242,242,245,0.5)' : 'rgba(23,23,26,0.4)', night ? 0xa0a0ac : 0x6a6a76),
    accent: cssColor(colors.action, 0x21409a),
    accentSoft: cssColor(night ? '#6f8fe8' : '#8fa4dd', night ? 0x6f8fe8 : 0x8fa4dd),
    text: cssColor(colors.ink, night ? 0xf2f2f5 : 0x17171a),
    textMuted: cssColor(colors.muted, night ? 0xa8a8b2 : 0x5a5a66),
    ok: cssColor(colors.ok, 0x1c6847),
    warn: cssColor(colors.warn, 0x8a5a00),
    labelBackground: night ? 'rgba(28,28,31,0.86)' : 'rgba(255,255,255,0.9)',
    night,
  };
}

export { ZONE_COLORS } from './palette';

export function cssColor(value: string, fallback = 0x8c8c8c): number {
  const hex = /#?([0-9a-f]{6})\b/i.exec(value.trim());
  if (hex) return Number.parseInt(hex[1], 16);
  const rgb = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i.exec(value);
  if (!rgb) return fallback;
  return (Math.round(Number(rgb[1])) << 16) | (Math.round(Number(rgb[2])) << 8) | Math.round(Number(rgb[3]));
}
