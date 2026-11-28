/**
 * Render one parsed diagram as a 3D wall of cards: reading order becomes depth.
 * The original SVG stays the default view; this is the explorable version.
 */
import {
  AmbientLight,
  BufferGeometry,
  Color,
  DirectionalLight,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshStandardMaterial,
  Shape,
  Vector3,
} from 'three';
import { cssColor, mount3D, type Mounted } from './runtime';
import type { DiagramModel } from '$lib/diagram-parse';

export async function mount(
  host: HTMLElement,
  params: { model: DiagramModel; step: { at: number } },
): Promise<Mounted> {
  const { model, step } = params;
  const cols = 4;

  return mount3D(host, ({ scene, camera }) => {
    const root = new Group();
    const style = getComputedStyle(document.documentElement);
    const action = cssColor(style.getPropertyValue('--action'), 0x21409a);
    const ink = cssColor(style.getPropertyValue('--ink'), 0x1a1815);
    const muted = cssColor(style.getPropertyValue('--muted'), 0x5c574e);

    scene.add(new AmbientLight(0xffffff, 1.8));
    const key = new DirectionalLight(0xffffff, 1.4);
    key.position.set(4, 8, 6);
    root.add(key);

    const positions = new Map<string, Vector3>();
    model.nodes.forEach((node, index) => {
      const col = index % cols;
      const row = Math.floor(index / cols);
      positions.set(
        node.id,
        new Vector3((col - (cols - 1) / 2) * 1.5, 0, (row - (Math.ceil(model.nodes.length / cols) - 1) / 2) * 1.35),
      );
    });

    const cards: { id: string; mesh: Mesh }[] = [];
    for (const node of model.nodes) {
      const at = positions.get(node.id)!;
      const shape = new Shape();
      const w = 1.1;
      const h = 0.5;
      const r = 0.08;
      shape.moveTo(-w / 2 + r, -h / 2);
      shape.lineTo(w / 2 - r, -h / 2);
      shape.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
      shape.lineTo(w / 2, h / 2 - r);
      shape.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
      shape.lineTo(-w / 2 + r, h / 2);
      shape.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
      shape.lineTo(-w / 2, -h / 2 + r);
      shape.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
      const geometry = new ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: false });
      const mesh = new Mesh(
        geometry,
        new MeshStandardMaterial({ color: new Color(node.accent ? action : ink).multiplyScalar(0.92), roughness: 0.5 }),
      );
      mesh.position.copy(at);
      mesh.rotation.x = -Math.PI / 2.5;
      mesh.userData.nodeId = node.id;
      root.add(mesh);
      cards.push({ id: node.id, mesh });
    }

    const points: number[] = [];
    for (const edge of model.edges) {
      const a = positions.get(edge.from);
      const b = positions.get(edge.to);
      if (!a || !b) continue;
      points.push(...a.toArray(), ...b.toArray());
    }
    if (points.length) {
      const geometry = new BufferGeometry();
      geometry.setAttribute('position', new Float32BufferAttribute(points, 3));
      root.add(new LineSegments(geometry, new LineBasicMaterial({ color: muted, transparent: true, opacity: 0.55 })));
    }

    camera.position.set(0, 3.2, 4.9);
    camera.lookAt(0, 0, 0);

    return {
      root,
      update: (delta) => {
        root.rotation.y += delta * 0.02;
        for (const [index, card] of cards.entries()) {
          const target = step.at < 0 || step.at === index ? 1.06 : 1;
          card.mesh.scale.setScalar(card.mesh.scale.x + (target - card.mesh.scale.x) * Math.min(delta * 6, 1));
        }
      },
    };
  });
}
