/**
 * Step-through explainers: the interactive versions of the book's key ideas.
 * The DOM panel beside the canvas carries the same text, so nothing depends on WebGL.
 *
 * Material colours come from the theme's surfaces and the accent; nodes used to be
 * painted with `--ink`, which made every box look like a black slab.
 */
import {
  AmbientLight,
  Box3,
  BoxGeometry,
  BufferGeometry,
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
import { mount3D, theme3d, type Mounted } from './runtime';
import { textSprite } from './labels';
import { frameBox } from './framing';

import type { ExplainerSpec } from './explainer-types';

export type { ExplainerSpec, ExplainerStep } from './explainer-types';

/** Where a label sits relative to its node, per layout. */
function labelOffset(layout: ExplainerSpec['layout'], at: Vector3): Vector3 {
  if (layout === 'ring') {
    // outside the ring, so the label never lands on the circle itself
    const outward = new Vector3(at.x, at.y, 0);
    if (outward.lengthSq() < 0.001) outward.set(0, 1, 0);
    return outward.normalize().multiplyScalar(0.66);
  }
  if (layout === 'column') return new Vector3(0, 0.62, 0);
  if (layout === 'row' || layout === 'grid') return new Vector3(0, 0.62, 0);
  return new Vector3(0, 0.62, 0);
}

const layouts: Record<ExplainerSpec['layout'], (index: number, total: number) => [number, number, number]> = {
  // a single row of six nodes is a thin band in a 16:9 canvas, so long rows wrap
  // into two lanes and the figure uses the frame instead of one strip of it
  row: (i, n) => {
    if (n <= 4) return [(i - (n - 1) / 2) * 2.4, 0, 0];
    const cols = Math.ceil(n / 2);
    const col = i % cols;
    const lane = Math.floor(i / cols);
    return [(col - (cols - 1) / 2) * 2.5, (0.5 - lane) * 3.0, 0];
  },
  // a true column: stacked vertically so nothing hides behind the node in front
  column: (i, n) => [0, ((n - 1) / 2 - i) * 1.55, 0],
  // Start the ring at the top and go clockwise, which is how the book draws
  // these, and keep it wide enough that neighbouring labels do not collide.
  ring: (i, n) => {
    const angle = Math.PI / 2 - (i / Math.max(n, 1)) * Math.PI * 2;
    const radius = n >= 6 ? 3.4 : 3.0;
    return [Math.cos(angle) * radius, Math.sin(angle) * radius, 0];
  },
  // a grid in x/z collapses into one line on screen, so the rows are lanes in y
  grid: (i, n) => {
    const cols = Math.max(Math.ceil(n / 2), 2);
    const col = i % cols;
    const lane = Math.floor(i / cols);
    return [(col - (cols - 1) / 2) * 2.4, (0.5 - lane) * 2.5, 0];
  },
  sphere: (i, n) => {
    const y = 1 - (i / Math.max(n - 1, 1)) * 2;
    const radius = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = i * 2.399963;
    return [Math.cos(theta) * radius * 2.2, y * 2.2, Math.sin(theta) * radius * 2.2];
  },
};

export async function mount(
  host: HTMLElement,
  params: { spec: ExplainerSpec; state: { at: number } },
): Promise<Mounted> {
  const { spec, state } = params;
  return mount3D(host, ({ scene, camera }) => {
    const root = new Group();
    let paint = theme3d();

    scene.add(new AmbientLight(0xffffff, paint.night ? 1.5 : 1.25));
    const key = new DirectionalLight(0xffffff, paint.night ? 2.2 : 1.8);
    key.position.set(4, 7, 5);
    root.add(key);
    const rim = new DirectionalLight(0xffffff, 0.5);
    rim.position.set(-5, -3, -4);
    root.add(rim);

    const positions = new Map<string, Vector3>();
    spec.nodes.forEach((node, index) => {
      const [x, y, z] = layouts[spec.layout](index, spec.nodes.length);
      positions.set(node.id, new Vector3(x, y, z));
    });

    const nodes: {
      id: string;
      mesh: Mesh;
      material: MeshStandardMaterial;
      label: ReturnType<typeof textSprite>;
    }[] = [];

    for (const node of spec.nodes) {
      const at = positions.get(node.id);
      if (!at) continue;
      const material = new MeshStandardMaterial({ color: paint.surfaceAlt, roughness: 0.55, metalness: 0.04 });
      const mesh =
        spec.layout === 'column'
          ? new Mesh(new BoxGeometry(2.0, 0.36, 0.9), material)
          : new Mesh(new SphereGeometry(0.3, 26, 18), material);
      mesh.position.copy(at);
      mesh.userData.nodeId = node.id;
      root.add(mesh);

      const label = textSprite(node.label, {
        color: paint.night ? '#f2f2f5' : '#17171a',
        background: paint.labelBackground,
        size: spec.layout === 'ring' ? 0.2 : 0.24,
        chars: spec.layout === 'ring' ? 12 : 14,
      });
      label.position.copy(at).add(labelOffset(spec.layout, at));
      label.renderOrder = 2;
      root.add(label);

      nodes.push({ id: node.id, mesh, material, label });
    }

    if (spec.layout === 'ring') {
      const ringRadius = spec.nodes.length >= 6 ? 3.4 : 3.0;
      const ring = new Mesh(
        new TorusGeometry(ringRadius, 0.008, 6, 140),
        new MeshStandardMaterial({ color: paint.edge, transparent: true, opacity: 0.55 }),
      );
      root.add(ring);
    }

    const links = new Group();
    root.add(links);

    function renderEdges(pairs: [string, string][]) {
      for (const child of [...links.children]) {
        links.remove(child);
        const line = child as LineSegments;
        line.geometry.dispose();
        (line.material as LineBasicMaterial).dispose();
      }
      for (const [a, b] of pairs) {
        const from = positions.get(a);
        const to = positions.get(b);
        if (!from || !to) continue;
        const geometry = new BufferGeometry();
        geometry.setAttribute('position', new Float32BufferAttribute([...from.toArray(), ...to.toArray()], 3));
        links.add(
          new LineSegments(geometry, new LineBasicMaterial({ color: paint.accent, transparent: true, opacity: 0.8 })),
        );
      }
    }

    // Measure the layout *and* the labels. A ring is 2.2 units across and a row is
    // wide and flat, so a single hardcoded half-extent crops one or the other.
    // Build the real bounds from nodes *and* labels. A symmetric box would leave a
    // column of right-hand labels hanging off-centre.
    const bounds = new Box3();
    for (const node of nodes) {
      const halfX = node.label.scale.x / 2;
      const halfY = node.label.scale.y / 2;
      const nodeHalf = spec.layout === 'column' ? 0.88 : 0.36;
      bounds.expandByPoint(node.mesh.position.clone().add(new Vector3(-nodeHalf, -0.24, 0)));
      bounds.expandByPoint(node.mesh.position.clone().add(new Vector3(nodeHalf, 0.24, 0)));
      bounds.expandByPoint(node.label.position.clone().sub(new Vector3(halfX, halfY, 0)));
      bounds.expandByPoint(node.label.position.clone().add(new Vector3(halfX, halfY, 0)));
    }
    const direction = new Vector3(0, spec.layout === 'column' ? 0.06 : 0.24, 1);
    const refit = () =>
      frameBox(camera, bounds, host, {
        padding: spec.layout === 'column' ? 0.1 : 0.07,
        direction,
        tilt: 0,
      });
    refit();

    let lastStep = Number.NaN;
    let dirty = true;
    return {
      root,
      update: (delta, elapsed) => {
        const step = spec.steps[state.at];
        // a theme change rebuilds the edge lines, which bake the accent colour in
        if (state.at !== lastStep || dirty) {
          lastStep = state.at;
          dirty = false;
          renderEdges(step?.edges ?? []);
        }
        const active = new Set(step?.active ?? []);
        for (const node of nodes) {
          const isActive = active.size === 0 || active.has(node.id);
          const target = isActive ? 1.28 : 0.86;
          node.mesh.scale.setScalar(node.mesh.scale.x + (target - node.mesh.scale.x) * Math.min(delta * 5, 1));
          if (isActive) {
            node.material.color.setHex(paint.accent);
            node.material.emissive.setHex(paint.accent);
            node.material.emissiveIntensity = 0.32;
          } else {
            node.material.color.setHex(paint.surfaceAlt);
            node.material.emissive.setHex(0x000000);
            node.material.emissiveIntensity = 0;
          }
        }
        root.rotation.y = Math.sin(elapsed * 0.15) * 0.16;
      },
      refit,
      retint: () => {
        paint = theme3d();
        dirty = true;
        for (const node of nodes) node.material.needsUpdate = true;
      },
    };
  });
}

import { EXPLAINERS } from './explainers.data';

export { EXPLAINERS };

export function explainerById(id: string): ExplainerSpec | undefined {
  return EXPLAINERS.find((spec) => spec.id === id);
}
