/**
 * The single WebGL host for every scene in the app.
 *
 * One place enforces the budgets: one render loop, one IntersectionObserver, DPR
 * capped, paused when the tab is hidden, a single static frame when the user
 * prefers reduced motion, and disposal that actually releases GPU memory.
 */
import { ACESFilmicToneMapping, PerspectiveCamera, Scene, WebGLRenderer, type Object3D } from 'three';

export interface SceneHandle {
  scene: Scene;
  camera: PerspectiveCamera;
  renderer: WebGLRenderer;
}

export interface SceneBuild {
  root: Object3D;
  update?: (delta: number, elapsed: number) => void;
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
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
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
    draw(0, elapsed);
  }

  draw(0, 0);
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
    ro?.disconnect();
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
    ink: read('--ink', '#1a1815'),
    muted: read('--muted', '#5c574e'),
    action: read('--action', '#21409a'),
    onAction: read('--on-action', '#ffffff'),
    stage: read('--stage', '#e9e5db'),
    ground: read('--ground', '#f2efe8'),
    card: read('--card', '#fbf9f4'),
    line: read('--line-strong', 'rgba(26,24,21,0.38)'),
    ok: read('--ok', '#1c6847'),
    warn: read('--warn', '#8a5a00'),
    bad: read('--bad', '#a4321f'),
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
