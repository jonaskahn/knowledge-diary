/**
 * Readiness orb: a shell that fills and brightens as questions are marked known.
 */
import {
  AmbientLight,
  DirectionalLight,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  TorusGeometry,
} from 'three';
import { mount3D, theme3d, type Mounted } from './runtime';

export async function mount(
  host: HTMLElement,
  params: { getRatio: () => number } = { getRatio: () => 0 },
): Promise<Mounted> {
  const getRatio = params.getRatio;
  return mount3D(host, ({ scene, camera }) => {
    const root = new Group();
    let paint = theme3d();

    scene.add(new AmbientLight(0xffffff, paint.night ? 1.4 : 1.2));
    const key = new DirectionalLight(0xffffff, paint.night ? 2.2 : 1.7);
    key.position.set(2.4, 3.4, 3.4);
    root.add(key);
    const rim = new DirectionalLight(0xffffff, 0.6);
    rim.position.set(-3, -2, -3);
    root.add(rim);

    const coreMaterial = new MeshStandardMaterial({
      color: paint.ok,
      emissive: paint.ok,
      emissiveIntensity: 0.3,
      roughness: 0.32,
      metalness: 0.05,
    });
    const core = new Mesh(new IcosahedronGeometry(0.62, 3), coreMaterial);
    root.add(core);

    const shellMaterial = new MeshBasicMaterial({
      color: paint.accent,
      wireframe: true,
      transparent: true,
      opacity: 0.34,
    });
    const shell = new Mesh(new IcosahedronGeometry(1.02, 3), shellMaterial);
    root.add(shell);

    const ringMaterial = new MeshStandardMaterial({
      color: paint.edge,
      transparent: true,
      opacity: 0.5,
      roughness: 0.5,
    });
    const rings = [1.32, 1.58].map((radius, index) => {
      const ring = new Mesh(new TorusGeometry(radius, 0.008, 8, 120), ringMaterial);
      ring.rotation.x = Math.PI / 2 + (index === 0 ? 0 : 0.6);
      root.add(ring);
      return ring;
    });

    camera.position.set(0, 0.8, 4.4);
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
        coreMaterial.emissiveIntensity = 0.3 + eased * 0.9;
        shell.scale.setScalar(0.82 + eased * 0.2);
      },
      retint: () => {
        paint = theme3d();
        coreMaterial.color.setHex(paint.ok);
        coreMaterial.emissive.setHex(paint.ok);
        shellMaterial.color.setHex(paint.accent);
        ringMaterial.color.setHex(paint.edge);
      },
    };
  });
}
