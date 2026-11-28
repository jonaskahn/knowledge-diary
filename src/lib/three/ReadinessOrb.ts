/**
 * Readiness orb: a shell that fills and brightens as questions are marked known.
 */
import {
  AmbientLight,
  Color,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PointLight,
  TorusGeometry,
} from 'three';
import { cssColor, mount3D, type Mounted } from './runtime';

export async function mount(
  host: HTMLElement,
  params: { getRatio: () => number } = { getRatio: () => 0 },
): Promise<Mounted> {
  const getRatio = params.getRatio;
  return mount3D(host, ({ scene, camera }) => {
    const root = new Group();
    const style = getComputedStyle(document.documentElement);
    const action = cssColor(style.getPropertyValue('--action'), 0x21409a);
    const muted = cssColor(style.getPropertyValue('--muted'), 0x5c574e);
    const ok = cssColor(style.getPropertyValue('--ok'), 0x1c6847);

    scene.add(new AmbientLight(0xffffff, 1.2));
    const light = new PointLight(0xffffff, 14, 22);
    light.position.set(2.4, 3, 3);
    root.add(light);

    const core = new Mesh(
      new IcosahedronGeometry(0.62, 3),
      new MeshStandardMaterial({ color: new Color(ok), emissive: new Color(ok).multiplyScalar(0.4), roughness: 0.3 }),
    );
    root.add(core);

    const shell = new Mesh(
      new IcosahedronGeometry(1.02, 3),
      new MeshBasicMaterial({ color: action, wireframe: true, transparent: true, opacity: 0.3 }),
    );
    root.add(shell);

    const ringMaterial = new MeshBasicMaterial({ color: muted, transparent: true, opacity: 0.35 });
    const rings = [1.32, 1.58].map((radius, index) => {
      const ring = new Mesh(new TorusGeometry(radius, 0.006, 6, 96), ringMaterial);
      ring.rotation.x = Math.PI / 2 + (index === 0 ? 0 : 0.6);
      root.add(ring);
      return ring;
    });

    camera.position.set(0, 0.7, 3.8);
    camera.lookAt(0, 0, 0);

    let eased = getRatio();
    return {
      root,
      update: (delta, elapsed) => {
        shell.rotation.y += delta * 0.22;
        shell.rotation.x = Math.sin(elapsed * 0.2) * 0.22;
        rings[0].rotation.z += delta * 0.12;
        rings[1].rotation.z -= delta * 0.08;
        eased += (getRatio() - eased) * Math.min(delta * 3, 1);
        core.scale.setScalar(0.55 + eased * 0.65);
        (core.material as MeshStandardMaterial).emissiveIntensity = 0.3 + eased * 0.9;
        shell.scale.setScalar(0.82 + eased * 0.2);
      },
    };
  });
}
