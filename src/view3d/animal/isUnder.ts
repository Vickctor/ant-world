import { type Camera, Vector3 } from '../gfx/three';

const middle = new Vector3();
const edge = new Vector3();

/** Whether (ndcX, ndcY) is within `mm` of `at` as the camera sees it. */
export function isUnder(
  camera: Camera,
  at: Vector3,
  mm: number,
  ndcX: number,
  ndcY: number,
): boolean {
  middle.copy(at).project(camera);
  if (middle.z > 1) return false;
  // As wide as it is drawn: a point as far up as the camera's own up reaches.
  edge.set(0, mm, 0).applyQuaternion(camera.quaternion).add(at).project(camera);
  const high = Math.hypot(edge.x - middle.x, edge.y - middle.y);
  edge.set(mm, 0, 0).applyQuaternion(camera.quaternion).add(at).project(camera);
  const wide = Math.hypot(edge.x - middle.x, edge.y - middle.y);
  return Math.hypot((ndcX - middle.x) / wide, (ndcY - middle.y) / high) < 1;
}
