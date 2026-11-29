/**
 * Concept map for one topic: glossary terms as nodes, edges where two terms are
 * mentioned close together in that topic's own prose. Generated from content, so
 * it stays honest when the book changes.
 */
import {
  AmbientLight,
  BufferGeometry,
  DirectionalLight,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  Vector3,
} from 'three';
import { mount3D, theme3d, type Mounted } from './runtime';
import { textSprite } from './labels';
import { frameExtents } from './framing';
import type { GlossaryTerm } from '$lib/content';

export interface ConceptInput {
  terms: GlossaryTerm[];
  /** the topic's own prose, used to compute co-occurrence links */
  paragraphs: string[];
  isKnown?: (term: string) => boolean;
}

export async function mount(host: HTMLElement, input: ConceptInput): Promise<Mounted> {
  const terms = input.terms.slice(0, 22);
  const inputLinks = buildLinks(input.paragraphs ?? [], terms);

  return mount3D(host, ({ scene, camera }) => {
    const root = new Group();
    let paint = theme3d();

    scene.add(new AmbientLight(0xffffff, paint.night ? 1.5 : 1.3));
    const key = new DirectionalLight(0xffffff, paint.night ? 2.1 : 1.7);
    key.position.set(3, 5, 5);
    root.add(key);
    const back = new DirectionalLight(0xffffff, 0.5);
    back.position.set(-4, -3, -4);
    root.add(back);

    const positions = new Map<string, Vector3>();
    terms.forEach((term, index) => {
      const y = 1 - (index / Math.max(terms.length - 1, 1)) * 2;
      const radius = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = index * 2.399963;
      positions.set(term.term, new Vector3(Math.cos(theta) * radius * 2.6, y * 2.4, Math.sin(theta) * radius * 2.6));
    });

    const nodes: {
      term: string;
      defined: boolean;
      mesh: Mesh;
      material: MeshStandardMaterial;
      label: ReturnType<typeof textSprite>;
      baseScale: number;
    }[] = [];

    for (const term of terms) {
      const at = positions.get(term.term);
      if (!at) continue;
      const defined = Boolean(term.def);
      const material = new MeshStandardMaterial({
        color: defined ? paint.accent : paint.textMuted,
        roughness: 0.42,
        metalness: 0.06,
      });
      const mesh = new Mesh(new SphereGeometry(defined ? 0.14 : 0.085, 20, 14), material);
      mesh.position.copy(at);
      mesh.userData.term = term.term;
      root.add(mesh);

      const label = textSprite(term.term, {
        color: paint.night ? '#f2f2f5' : '#17171a',
        background: paint.labelBackground,
        size: 0.24,
        chars: 16,
      });
      label.position.set(at.x, at.y + 0.42, at.z);
      label.renderOrder = 2;
      root.add(label);

      nodes.push({ term: term.term, defined, mesh, material, label, baseScale: 1 });
    }

    const edges = new Group();
    root.add(edges);
    const points: number[] = [];
    for (const link of inputLinks) {
      const a = positions.get(link.a);
      const b = positions.get(link.b);
      if (!a || !b) continue;
      points.push(...a.toArray(), ...b.toArray());
    }
    if (points.length) {
      const geometry = new BufferGeometry();
      geometry.setAttribute('position', new Float32BufferAttribute(points, 3));
      edges.add(
        new LineSegments(
          geometry,
          new LineBasicMaterial({ color: paint.edge, transparent: true, opacity: paint.night ? 0.4 : 0.3 }),
        ),
      );
    }

    const half = new Vector3(0.95, 0.38, 0.38);
    const refit = () =>
      frameExtents(camera, [...positions.values()], half, host, {
        padding: 0.08,
        direction: new Vector3(0, 0.2, 1),
      });
    refit();

    // gentle drag to rotate
    let dragging = false;
    let lastX = 0;
    let spin = 0;
    let velocity = 0.0014;
    const onDown = (event: PointerEvent) => {
      dragging = true;
      lastX = event.clientX;
    };
    const onUp = () => {
      dragging = false;
    };
    const onMove = (event: PointerEvent) => {
      if (!dragging) return;
      const dx = event.clientX - lastX;
      lastX = event.clientX;
      spin += dx * 0.006;
      velocity = 0;
    };
    host.addEventListener('pointerdown', onDown);
    host.addEventListener('pointerup', onUp);
    host.addEventListener('pointerleave', onUp);
    host.addEventListener('pointermove', onMove);

    return {
      root,
      update: (delta) => {
        if (!dragging) spin += velocity;
        root.rotation.y = spin;
        for (const node of nodes) {
          const known = Boolean(input.isKnown?.(node.term));
          const target = known ? 1.5 : 1;
          const next = node.mesh.scale.x + (target - node.mesh.scale.x) * Math.min(delta * 6, 1);
          node.mesh.scale.setScalar(next);
          node.material.color.setHex(known ? paint.ok : node.defined ? paint.accent : paint.textMuted);
        }
      },
      refit,
      retint: () => {
        paint = theme3d();
        for (const node of nodes) node.material.needsUpdate = true;
        const line = edges.children[0] as LineSegments | undefined;
        if (line) (line.material as LineBasicMaterial).color.setHex(paint.edge);
      },
      teardown: () => {
        host.removeEventListener('pointerdown', onDown);
        host.removeEventListener('pointerup', onUp);
        host.removeEventListener('pointerleave', onUp);
        host.removeEventListener('pointermove', onMove);
      },
    };
  });
}

/** Co-occurrence weight: two terms mentioned in the same paragraph. */
export function buildLinks(paragraphs: string[], terms: GlossaryTerm[]) {
  const lowered = paragraphs.map((paragraph) => paragraph.toLowerCase());
  const seen = new Map<string, number>();
  for (let i = 0; i < terms.length; i += 1) {
    for (let j = i + 1; j < terms.length; j += 1) {
      const a = terms[i].term.toLowerCase();
      const b = terms[j].term.toLowerCase();
      if (a.length < 3 || b.length < 3) continue;
      let weight = 0;
      for (const paragraph of lowered) {
        if (paragraph.includes(a) && paragraph.includes(b)) weight += 1;
      }
      if (weight) seen.set(`${terms[i].term}\u0000${terms[j].term}`, weight);
    }
  }
  return [...seen.entries()]
    .map(([key, weight]) => {
      const [a, b] = key.split('\u0000');
      return { a, b, weight };
    })
    .sort((x, y) => y.weight - x.weight)
    .slice(0, 44);
}
