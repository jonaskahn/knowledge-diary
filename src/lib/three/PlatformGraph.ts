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
import { ZONE_COLORS, cssColor, mount3D, theme3d, type Mounted } from './runtime';
import { textSprite } from './labels';
import { framePoints } from './framing';
import { stages, zones } from '$lib/content';

export async function mount(host: HTMLElement, params: { onPick: (id: string) => void }): Promise<Mounted> {
  const { onPick } = params;
  return mount3D(
    host,
    ({ scene, camera }) => {
      const root = new Group();
      let paint = theme3d();

      scene.add(new AmbientLight(0xffffff, paint.night ? 1.5 : 1.25));
      const key = new DirectionalLight(0xffffff, paint.night ? 2.2 : 1.8);
      key.position.set(4, 9, 6);
      root.add(key);
      const rim = new DirectionalLight(0xffffff, 0.5);
      rim.position.set(-5, -4, -5);
      root.add(rim);

      const nodes: {
        id: string;
        name: string;
        mesh: Mesh;
        label: ReturnType<typeof textSprite>;
        home: Vector3;
      }[] = [];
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
        const spread = 2.6 + zoneIndex * 0.42;
        const home = new Vector3(Math.cos(angle) * spread, (zoneIndex - 2) * 1.15, Math.sin(angle) * spread);

        const color = new Color(palette.get(stage.zone) ?? 0x2f55c4);
        const mesh = new Mesh(
          new SphereGeometry(0.22, 24, 16),
          new MeshStandardMaterial({
            color,
            emissive: color.clone().multiplyScalar(paint.night ? 0.28 : 0.16),
            roughness: 0.34,
            metalness: 0.1,
          }),
        );
        mesh.position.copy(home);
        mesh.userData.stageId = stage.id;
        root.add(mesh);

        const label = textSprite(stage.name, {
          color: paint.night ? '#f2f2f5' : '#17171a',
          background: paint.labelBackground,
          size: 0.19,
          chars: 15,
        });
        // ten names at once in a narrow hero is unreadable; the hovered one is enough
        label.visible = false;
        // push the label away from the centre so two neighbouring stages never
        // print on top of each other
        const outward = new Vector3(home.x, 0, home.z).normalize().multiplyScalar(0.62);
        const labelAt = new Vector3(home.x + outward.x, home.y - 0.34, home.z + outward.z);
        label.position.copy(labelAt);
        label.renderOrder = 2;
        root.add(label);

        nodes.push({ id: stage.id, name: stage.name, mesh, label, home });
      }

      const linePoints: number[] = [];
      for (let i = 0; i < nodes.length - 1; i += 1) {
        linePoints.push(...nodes[i].home.toArray(), ...nodes[i + 1].home.toArray());
      }
      const lineGeometry = new BufferGeometry();
      lineGeometry.setAttribute('position', new Float32BufferAttribute(linePoints, 3));
      root.add(
        new LineSegments(
          lineGeometry,
          new LineBasicMaterial({ color: paint.edge, transparent: true, opacity: paint.night ? 0.45 : 0.32 }),
        ),
      );

      // only the hovered stage shows a name, so frame the graph itself with a
      // margin wide enough for the label that will appear
      const refit = () =>
        framePoints(
          camera,
          nodes.map((node) => node.home),
          host,
          {
            padding: 0.42,
            direction: new Vector3(0, 0.28, 1),
          },
        );
      refit();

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

      const onMove = (event: PointerEvent) => {
        hover = pick(event);
        host.style.cursor = hover ? 'pointer' : 'grab';
      };
      const onClick = (event: PointerEvent) => {
        const id = pick(event);
        if (id) onPick(id);
      };
      host.addEventListener('pointermove', onMove);
      host.addEventListener('click', onClick);

      return {
        root,
        update: (delta, elapsed) => {
          // a sway reads as depth without dragging every label across the screen
          root.rotation.y = Math.sin(elapsed * 0.22) * 0.26;
          for (const node of nodes) {
            const target = hover === node.id ? 1.45 : 1;
            node.mesh.scale.setScalar(node.mesh.scale.x + (target - node.mesh.scale.x) * Math.min(delta * 8, 1));
            node.mesh.position.y = node.home.y + Math.sin(elapsed * 0.8 + node.home.x) * 0.02;
            node.label.position.y = node.mesh.position.y - 0.4;
            node.label.visible = hover === node.id;
          }
        },
        refit,
        retint: () => {
          // the zone colours are the content here, so only the connector and the
          // labels need to move with the theme; re-reading edge colour is enough
          paint = theme3d();
          const line = root.children.find((child) => child instanceof LineSegments) as LineSegments | undefined;
          if (line) (line.material as LineBasicMaterial).color.setHex(paint.edge);
        },
        teardown: () => {
          host.removeEventListener('pointermove', onMove);
          host.removeEventListener('click', onClick);
        },
      };
    },
    { antialias: true },
  );
}
