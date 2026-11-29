/**
 * Ambient field for the overview: drifting line segments at low contrast.
 * One draw call, paused offscreen, skipped on small screens and reduced motion.
 */
import {
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  Points,
  PointsMaterial,
} from 'three';
import { mount3D, theme3d, type Mounted } from './runtime';

export async function mount(host: HTMLElement): Promise<Mounted> {
  return mount3D(host, ({ scene }) => {
    const root = new Group();
    let paint = theme3d();

    let seed = 12345;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };

    const lines: number[] = [];
    const dots: number[] = [];
    for (let i = 0; i < 340; i += 1) {
      const x = (rand() - 0.5) * 26;
      const y = (rand() - 0.5) * 10;
      const z = (rand() - 0.5) * 12;
      const len = 0.25 + rand() * 0.9;
      lines.push(x, y, z, x + len, y + (rand() - 0.5) * 0.3, z);
      dots.push(x, y, z);
    }

    const lineMaterial = new LineBasicMaterial({
      color: paint.accent,
      transparent: true,
      opacity: paint.night ? 0.28 : 0.22,
    });
    const lineGeometry = new BufferGeometry();
    lineGeometry.setAttribute('position', new Float32BufferAttribute(lines, 3));
    root.add(new LineSegments(lineGeometry, lineMaterial));

    const dotMaterial = new PointsMaterial({
      color: paint.accent,
      size: 0.06,
      transparent: true,
      opacity: paint.night ? 0.4 : 0.3,
      sizeAttenuation: true,
    });
    const dotGeometry = new BufferGeometry();
    dotGeometry.setAttribute('position', new Float32BufferAttribute(dots, 3));
    root.add(new Points(dotGeometry, dotMaterial));

    let drift = 0;
    return {
      root,
      update: (delta) => {
        drift += delta * 0.012;
        root.position.x = Math.sin(drift) * 1.6;
        root.rotation.z = Math.sin(drift * 0.4) * 0.02;
      },
      retint: () => {
        paint = theme3d();
        lineMaterial.color.setHex(paint.accent);
        lineMaterial.opacity = paint.night ? 0.28 : 0.22;
        dotMaterial.color.setHex(paint.accent);
        dotMaterial.opacity = paint.night ? 0.4 : 0.3;
      },
    };
  });
}
