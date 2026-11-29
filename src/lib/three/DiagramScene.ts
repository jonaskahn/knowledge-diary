/**
 * Render one parsed diagram as a 3D stack of cards: each row of the diagram sits
 * a step further back, so reading order becomes depth. The original SVG stays the
 * default view; this is the explorable one.
 *
 * Cards face the camera and carry their own label, which is what makes the scene
 * legible: an earlier version tilted unlabelled slabs and painted them with the
 * text colour, so the figure read as a pile of black shapes.
 */
import {
  AmbientLight,
  Box3,
  BufferGeometry,
  DirectionalLight,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Vector3,
} from 'three';
import { mount3D, theme3d, type Mounted } from './runtime';
import { textSprite } from './labels';
import { frameBox } from './framing';
import type { DiagramModel } from '$lib/diagram-parse';

const CARD_W = 2.1;
const CARD_H = 1.05;
const GAP_X = 2.45;
const GAP_Z = 1.5;

export async function mount(
  host: HTMLElement,
  params: { model: DiagramModel; step: { at: number } },
): Promise<Mounted> {
  const { model, step } = params;
  const cols = model.nodes.length > 6 ? 4 : Math.max(Math.min(model.nodes.length, 4), 1);
  const rows = Math.ceil(model.nodes.length / cols);

  return mount3D(host, ({ scene, camera }) => {
    const root = new Group();
    let paint = theme3d();

    scene.add(new AmbientLight(0xffffff, paint.night ? 1.5 : 1.3));
    const key = new DirectionalLight(0xffffff, paint.night ? 2.1 : 1.6);
    key.position.set(3, 5, 8);
    root.add(key);
    const fill = new DirectionalLight(0xffffff, 0.5);
    fill.position.set(-4, -2, 6);
    root.add(fill);

    const positions = new Map<string, Vector3>();
    model.nodes.forEach((node, index) => {
      const col = index % cols;
      const row = Math.floor(index / cols);
      // rows step back in Z and down by more than a card is tall, so a multi-row
      // diagram reads as a staircase instead of a pile of overlapping cards
      positions.set(node.id, new Vector3((col - (cols - 1) / 2) * GAP_X, -row * (CARD_H + 0.5), -row * GAP_Z));
    });

    const cards: {
      index: number;
      accent: boolean;
      mesh: Mesh;
      material: MeshStandardMaterial;
      base: number;
      label: ReturnType<typeof textSprite>;
    }[] = [];

    for (const [index, node] of model.nodes.entries()) {
      const at = positions.get(node.id);
      if (!at) continue;

      const base = node.accent ? paint.accent : paint.surfaceAlt;
      const material = new MeshStandardMaterial({
        color: base,
        roughness: 0.7,
        metalness: 0.02,
        transparent: true,
        opacity: 0.98,
      });
      const mesh = new Mesh(new PlaneGeometry(CARD_W, CARD_H), material);
      mesh.position.copy(at);
      mesh.userData.nodeId = node.id;
      root.add(mesh);

      const label = textSprite(node.sub ? `${node.label}\n${node.sub}` : node.label || 'step', {
        color: node.accent ? (paint.night ? '#0a1230' : '#101a3a') : paint.night ? '#f2f2f5' : '#17171a',
        background: '',
        size: 0.19,
        chars: 15,
        lines: 2,
      });
      label.position.set(at.x, at.y, at.z + 0.03);
      label.renderOrder = 2;
      root.add(label);

      cards.push({ index, accent: Boolean(node.accent), mesh, material, base, label });
    }
    const points: number[] = [];
    for (const edge of model.edges) {
      const a = positions.get(edge.from);
      const b = positions.get(edge.to);
      if (!a || !b) continue;
      points.push(a.x, a.y, a.z + 0.02, b.x, b.y, b.z + 0.02);
    }
    if (points.length) {
      const geometry = new BufferGeometry();
      geometry.setAttribute('position', new Float32BufferAttribute(points, 3));
      root.add(
        new LineSegments(
          geometry,
          new LineBasicMaterial({ color: paint.edge, transparent: true, opacity: paint.night ? 0.6 : 0.45 }),
        ),
      );
    }

    // A card is not a point: frame its real half-extents, and frame the whole
    // staircase including the last row's depth, or the far row is clipped.
    const bounds = new Box3();
    for (const at of positions.values()) {
      bounds.expandByPoint(at.clone().add(new Vector3(-CARD_W / 2, -CARD_H / 2 - 0.35, -0.05)));
      bounds.expandByPoint(at.clone().add(new Vector3(CARD_W / 2, CARD_H / 2 + 0.35, 0.05)));
    }
    const refit = () => frameBox(camera, bounds, host, { padding: 0.06, direction: new Vector3(0, 0.12, 1) });
    refit();

    return {
      root,
      update: (delta) => {
        for (const card of cards) {
          const focused = step.at < 0 || step.at === card.index;
          const target = focused ? 1.06 : 1;
          const next = card.mesh.scale.x + (target - card.mesh.scale.x) * Math.min(delta * 6, 1);
          card.mesh.scale.setScalar(next);
          card.material.emissive.setHex(card.accent && focused ? paint.accent : 0x000000);
          card.material.emissiveIntensity = card.accent && focused ? 0.3 : 0;
          card.material.opacity = focused ? 0.98 : 0.62;
        }
      },
      refit,
      retint: () => {
        paint = theme3d();
        for (const card of cards) {
          card.base = card.accent ? paint.accent : paint.surfaceAlt;
          card.material.color.setHex(card.base);
          card.material.needsUpdate = true;
        }
      },
    };
  });
}
