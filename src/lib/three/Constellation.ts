/**
 * Concept map for one topic: glossary terms as nodes, edges where two terms are
 * mentioned close together in that topic's own prose. Generated from content, so
 * it stays honest when the book changes.
 */
import {
  AmbientLight,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshStandardMaterial,
  PointLight,
  SphereGeometry,
  Vector3,
} from 'three';
import { cssColor, mount3D, type Mounted } from './runtime';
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
    const style = getComputedStyle(document.documentElement);
    const action = cssColor(style.getPropertyValue('--action'), 0x21409a);
    const muted = cssColor(style.getPropertyValue('--muted'), 0x5c574e);

    scene.add(new AmbientLight(0xffffff, 1.5));
    const light = new PointLight(0xffffff, 10, 30);
    light.position.set(3, 5, 5);
    root.add(light);

    const positions = new Map<string, Vector3>();
    terms.forEach((term, index) => {
      const y = 1 - (index / Math.max(terms.length - 1, 1)) * 2;
      const radius = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = index * 2.399963;
      positions.set(term.term, new Vector3(Math.cos(theta) * radius * 2.1, y * 2.1, Math.sin(theta) * radius * 2.1));
    });

    const meshes: { term: string; mesh: Mesh }[] = [];
    for (const term of terms) {
      const at = positions.get(term.term)!;
      const defined = Boolean(term.def);
      const color = new Color(defined ? action : muted);
      const mesh = new Mesh(
        new SphereGeometry(defined ? 0.055 : 0.032, 12, 8),
        new MeshStandardMaterial({
          color,
          emissive: color.clone().multiplyScalar(defined ? 0.45 : 0.1),
          roughness: 0.4,
        }),
      );
      mesh.position.copy(at);
      mesh.userData.term = term.term;
      root.add(mesh);
      meshes.push({ term: term.term, mesh });
    }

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
      root.add(new LineSegments(geometry, new LineBasicMaterial({ color: muted, transparent: true, opacity: 0.28 })));
    }

    camera.position.set(0, 0.6, 8.6);
    camera.lookAt(0, 0, 0);

    // gentle drag to rotate
    let dragging = false;
    let lastX = 0;
    let spin = 0;
    let velocity = 0.0014;
    host.addEventListener('pointerdown', (event) => {
      dragging = true;
      lastX = event.clientX;
    });
    host.addEventListener('pointerup', () => {
      dragging = false;
    });
    host.addEventListener('pointerleave', () => {
      dragging = false;
    });
    host.addEventListener('pointermove', (event) => {
      if (!dragging) return;
      const dx = event.clientX - lastX;
      lastX = event.clientX;
      spin += dx * 0.006;
      velocity = 0;
    });
    return {
      root,
      update: (delta) => {
        if (!dragging) spin += velocity;
        root.rotation.y = spin;
        if (input.isKnown) {
          for (const item of meshes) {
            const wanted = input.isKnown(item.term) ? 1.9 : 1;
            const next = item.mesh.scale.x + (wanted - item.mesh.scale.x) * Math.min(delta * 6, 1);
            item.mesh.scale.setScalar(next);
          }
        }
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
