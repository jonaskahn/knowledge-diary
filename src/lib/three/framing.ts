/**
 * Camera framing for every scene.
 *
 * Hardcoded camera positions are why figures were cropped and the hero sat in the
 * corner of its canvas: the layout changes with the number of nodes, the number of
 * columns and the aspect ratio of the box it renders into. This measures the
 * content and pulls back far enough for all of it to fit.
 */
import { Box3, PerspectiveCamera, Vector3 } from 'three';

export interface FrameOptions {
  /** extra room around the content, as a fraction of its size (0.2 = 20%) */
  padding?: number;
  /** direction the camera sits in, relative to the content centre */
  direction?: Vector3;
  /** how much of the content's height the camera may cheat above */
  tilt?: number;
}

/**
 * Place `camera` so `box` (in world space) fits in the host's current viewport.
 * Returns the distance used, which is handy for sizing point clouds.
 */
export function frameBox(camera: PerspectiveCamera, box: Box3, host: HTMLElement, options: FrameOptions = {}): number {
  const { padding = 0.22, direction = new Vector3(0, 0.28, 1), tilt = 0 } = options;

  const size = box.getSize(new Vector3());
  const center = box.getCenter(new Vector3());

  const width = Math.max(size.x, 0.001);
  const height = Math.max(size.y, 0.001);
  const depth = Math.max(size.z, 0.001);

  const aspect = Math.max(host.clientWidth || 1, 1) / Math.max(host.clientHeight || 1, 1);
  const vFov = (camera.fov * Math.PI) / 180;
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
  const margin = 1 + padding;

  // The nearest part of the content is half the depth closer than its centre, so
  // the distance has to cover the width *at that near plane*. Forgetting this
  // term is what crops the front row of a receding diagram.
  const halfDepth = depth / 2;
  const forHeight = (height * margin * 0.5) / Math.tan(vFov / 2) + halfDepth;
  const forWidth = (width * margin * 0.5) / Math.tan(hFov / 2) + halfDepth;

  const distance = Math.max(forHeight, forWidth, 1) + 0.001;

  camera.position.copy(center).add(direction.clone().normalize().multiplyScalar(distance));
  if (tilt) camera.position.y += tilt;
  camera.lookAt(center);
  camera.near = Math.max(distance / 400, 0.05);
  camera.far = distance * 8;
  camera.updateProjectionMatrix();
  return distance;
}

/** Frame an arbitrary set of points, which is what most scenes actually have. */
export function framePoints(camera: PerspectiveCamera, points: Vector3[], host: HTMLElement, options?: FrameOptions) {
  const box = new Box3();
  for (const point of points) box.expandByPoint(point);
  if (box.isEmpty()) box.set(new Vector3(-1, -1, -1), new Vector3(1, 1, 1));
  return frameBox(camera, box, host, options);
}

/**
 * Frame points that each stand for something with a size — a card, a labelled
 * node. Passing only centres crops the outermost object, which is exactly what
 * happens if you forget the half-extents.
 */
export function frameExtents(
  camera: PerspectiveCamera,
  points: Vector3[],
  half: Vector3,
  host: HTMLElement,
  options?: FrameOptions,
) {
  const box = new Box3();
  for (const point of points) {
    box.expandByPoint(point.clone().sub(half));
    box.expandByPoint(point.clone().add(half));
  }
  if (box.isEmpty()) box.set(new Vector3(-1, -1, -1), new Vector3(1, 1, 1));
  return frameBox(camera, box, host, options);
}
