/**
 * Platform graph: the ten stages as a 3D lattice grouped by zone.
 * Clicking a node routes to that stage. This is the hero of the overview page.
 */
import {
  AmbientLight,
  BufferGeometry,
  Color,
  DirectionalLight,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshStandardMaterial,
  Raycaster,
  SphereGeometry,
  Vector2,
  Vector3,
} from 'three';
import { ZONE_COLORS, cssColor, mount3D, type Mounted } from './runtime';
import { stages, zones } from '$lib/content';

export async function mount(host: HTMLElement, params: { onPick: (id: string) => void }): Promise<Mounted> {
  const { onPick } = params;
  return mount3D(
    host,
    ({ scene, camera }) => {
      const root = new Group();
      scene.add(new AmbientLight(0xffffff, 1.6));
      const key = new DirectionalLight(0xffffff, 1.5);
      key.position.set(4, 9, 6);
      root.add(key);

      const nodes: { id: string; mesh: Mesh; home: Vector3 }[] = [];
      const ringFor: Record<string, number> = { design: 0, data: 1, user: 2, base: 3, lead: 4 };
      const grouped = new Map<string, typeof stages>();
      for (const stage of stages) {
        if (!grouped.has(stage.zone)) grouped.set(stage.zone, []);
        grouped.get(stage.zone)!.push(stage);
      }
      const palette = new Map(zones.map(([id]) => [id, cssColor(ZONE_COLORS[id] ?? '#2f55c4')]));

      for (const stage of stages) {
        const zoneIndex = ringFor[stage.zone] ?? 0;
        const siblings = grouped.get(stage.zone) ?? [];
        const index = siblings.findIndex((s) => s.id === stage.id);
        const angle = (index / Math.max(siblings.length, 1)) * Math.PI * 2 + zoneIndex * 0.7;
        const spread = 2.6 + zoneIndex * 0.5;
        const home = new Vector3(Math.cos(angle) * spread, (zoneIndex - 2) * 1.05, Math.sin(angle) * spread);

        const color = new Color(palette.get(stage.zone) ?? 0x2f55c4);
        const mesh = new Mesh(
          new SphereGeometry(0.155, 18, 12),
          new MeshStandardMaterial({
            color,
            emissive: color.clone().multiplyScalar(0.4),
            roughness: 0.35,
            metalness: 0.1,
          }),
        );
        mesh.position.copy(home);
        mesh.userData.stageId = stage.id;
        root.add(mesh);
        nodes.push({ id: stage.id, mesh, home });
      }

      const linePoints: number[] = [];
      for (let i = 0; i < nodes.length - 1; i += 1) {
        linePoints.push(...nodes[i].home.toArray(), ...nodes[i + 1].home.toArray());
      }
      const lineGeometry = new BufferGeometry();
      lineGeometry.setAttribute('position', new Float32BufferAttribute(linePoints, 3));
      const lineColor = cssColor(getComputedStyle(document.documentElement).getPropertyValue('--muted'), 0x5c574e);
      root.add(
        new LineSegments(lineGeometry, new LineBasicMaterial({ color: lineColor, transparent: true, opacity: 0.4 })),
      );

      camera.position.set(0, 1.6, 7.2);
      camera.lookAt(0, 0, 0);

      let spin = 0;
      let hover: string | null = null;
      const pointer = new Vector2();
      const raycaster = new Raycaster();

      function pick(event: PointerEvent): string | null {
        const rect = host.getBoundingClientRect();
        pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(
          nodes.map((n) => n.mesh),
          false,
        );
        return hits.length ? (hits[0].object.userData.stageId as string) : null;
      }

      host.addEventListener('pointermove', (event) => {
        hover = pick(event);
        host.style.cursor = hover ? 'pointer' : 'grab';
      });
      host.addEventListener('click', (event) => {
        const id = pick(event);
        if (id) onPick(id);
      });

      return {
        root,
        update: (delta, elapsed) => {
          spin += delta * 0.07;
          root.rotation.y = spin;
          for (const node of nodes) {
            const target = hover === node.id ? 1.5 : 1;
            node.mesh.scale.setScalar(node.mesh.scale.x + (target - node.mesh.scale.x) * Math.min(delta * 8, 1));
            node.mesh.position.y = node.home.y + Math.sin(elapsed * 0.8 + node.home.x) * 0.02;
          }
        },
      };
    },
    { antialias: true },
  );
}
