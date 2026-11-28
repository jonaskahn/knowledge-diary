/**
 * Ambient field for the overview: drifting line segments at low contrast.
 * One draw call, paused offscreen, skipped on small screens and reduced motion.
 */
import {
  AmbientLight,
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  Points,
  PointsMaterial,
} from 'three';
import { cssColor, mount3D, type Mounted } from './runtime';

export async function mount(host: HTMLElement): Promise<Mounted> {
  return mount3D(host, ({ scene }) => {
    const root = new Group();
    scene.add(new AmbientLight(0xffffff, 1));
    const color = cssColor(getComputedStyle(document.documentElement).getPropertyValue('--muted'), 0x5c574e);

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

    const lineGeometry = new BufferGeometry();
    lineGeometry.setAttribute('position', new Float32BufferAttribute(lines, 3));
    root.add(new LineSegments(lineGeometry, new LineBasicMaterial({ color, transparent: true, opacity: 0.16 })));

    const dotGeometry = new BufferGeometry();
    dotGeometry.setAttribute('position', new Float32BufferAttribute(dots, 3));
    root.add(
      new Points(
        dotGeometry,
        new PointsMaterial({ color, size: 0.035, transparent: true, opacity: 0.26, sizeAttenuation: true }),
      ),
    );

    let drift = 0;
    return {
      root,
      update: (delta) => {
        drift += delta * 0.012;
        root.position.x = Math.sin(drift) * 1.6;
        root.rotation.z = Math.sin(drift * 0.4) * 0.02;
      },
    };
  });
}
