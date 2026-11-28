/**
 * Step-through explainers: the interactive versions of the book's key ideas.
 * The DOM panel beside the canvas carries the same text, so nothing depends on WebGL.
 */
import {
  AmbientLight,
  BoxGeometry,
  BufferGeometry,
  Color,
  DirectionalLight,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three';
import { cssColor, mount3D, type Mounted } from './runtime';

import type { ExplainerSpec } from './explainer-types';

export type { ExplainerSpec, ExplainerStep } from './explainer-types';

const layouts: Record<ExplainerSpec['layout'], (index: number, total: number) => [number, number, number]> = {
  row: (i, n) => [(i - (n - 1) / 2) * 1.5, 0, 0],
  column: (i, n) => [0, 0, (i - (n - 1) / 2) * 1.4],
  ring: (i, n) => {
    const angle = (i / Math.max(n, 1)) * Math.PI * 2;
    return [Math.cos(angle) * 1.9, 0, Math.sin(angle) * 1.9];
  },
  grid: (i, n) => {
    const cols = Math.ceil(Math.sqrt(n));
    return [((i % cols) - (cols - 1) / 2) * 1.5, 0, (Math.floor(i / cols) - (cols - 1) / 2) * 1.4];
  },
  sphere: (i, n) => {
    const y = 1 - (i / Math.max(n - 1, 1)) * 2;
    const radius = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = i * 2.399963;
    return [Math.cos(theta) * radius * 2, y * 2, Math.sin(theta) * radius * 2];
  },
};

export async function mount(
  host: HTMLElement,
  params: { spec: ExplainerSpec; state: { at: number } },
): Promise<Mounted> {
  const { spec, state } = params;
  return mount3D(host, ({ scene, camera }) => {
    const root = new Group();
    const style = getComputedStyle(document.documentElement);
    const action = cssColor(style.getPropertyValue('--action'), 0x21409a);
    const muted = cssColor(style.getPropertyValue('--muted'), 0x5c574e);
    const ink = cssColor(style.getPropertyValue('--ink'), 0x1a1815);

    scene.add(new AmbientLight(0xffffff, 1.7));
    const key = new DirectionalLight(0xffffff, 1.4);
    key.position.set(4, 7, 5);
    root.add(key);

    const positions = new Map<string, Vector3>();
    spec.nodes.forEach((node, index) => {
      const [x, y, z] = layouts[spec.layout](index, spec.nodes.length);
      positions.set(node.id, new Vector3(x, y, z));
    });

    const shells: { id: string; mesh: Mesh }[] = [];
    for (const node of spec.nodes) {
      const at = positions.get(node.id)!;
      const mesh =
        spec.layout === 'column'
          ? new Mesh(new BoxGeometry(0.9, 0.2, 0.9), new MeshStandardMaterial({ color: ink, roughness: 0.55 }))
          : new Mesh(
              new SphereGeometry(0.2, 20, 14),
              new MeshStandardMaterial({ color: new Color(action), roughness: 0.4 }),
            );
      mesh.position.copy(at);
      mesh.userData.nodeId = node.id;
      root.add(mesh);
      shells.push({ id: node.id, mesh });
    }

    if (spec.layout === 'ring') {
      const ring = new Mesh(
        new TorusGeometry(1.9, 0.005, 4, 120),
        new MeshStandardMaterial({ color: muted, transparent: true, opacity: 0.4 }),
      );
      root.add(ring);
    }

    const lines = new Map<string, LineSegments>();
    function renderEdges(pairs: [string, string][]) {
      for (const line of lines.values()) {
        root.remove(line);
        line.geometry.dispose();
      }
      lines.clear();
      for (const [a, b] of pairs) {
        const from = positions.get(a);
        const to = positions.get(b);
        if (!from || !to) continue;
        const key = `${a}:${b}`;
        const geometry = new BufferGeometry();
        geometry.setAttribute('position', new Float32BufferAttribute([...from.toArray(), ...to.toArray()], 3));
        const line = new LineSegments(
          geometry,
          new LineBasicMaterial({ color: action, transparent: true, opacity: 0.75 }),
        );
        lines.set(key, line);
        root.add(line);
      }
    }

    camera.position.set(0, 3, 5);
    camera.lookAt(0, 0, 0);

    let lastStep = -1;
    return {
      root,
      update: (delta, elapsed) => {
        const step = spec.steps[state.at];
        if (state.at !== lastStep) {
          lastStep = state.at;
          renderEdges(step?.edges ?? []);
        }
        const active = new Set(step?.active ?? []);
        for (const shell of shells) {
          const isActive = active.size === 0 || active.has(shell.id);
          const target = isActive ? 1.25 : 0.72;
          shell.mesh.scale.setScalar(shell.mesh.scale.x + (target - shell.mesh.scale.x) * Math.min(delta * 5, 1));
          const material = shell.mesh.material as MeshStandardMaterial;
          material.emissive = new Color(action).multiplyScalar(isActive ? 0.42 : 0);
        }
        root.rotation.y = Math.sin(elapsed * 0.15) * 0.32;
      },
    };
  });
}

import { EXPLAINERS } from './explainers.data';

export { EXPLAINERS };

export function explainerById(id: string): ExplainerSpec | undefined {
  return EXPLAINERS.find((spec) => spec.id === id);
}
