import {
  BufferAttribute,
  BufferGeometry,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  Vector3,
} from '../gfx/three';

/** An ant's gaster, thorax and head: where along it, and how long and thick (mm). */
const PARTS = [
  [-1.5, 1.25, 0.8],
  [0, 0.8, 0.45],
  [1.25, 0.65, 0.55],
] as const;

/** The ant in the bird's beak, until it is swallowed (MV-02). */
export class BeakMorsel {
  readonly mesh: Mesh<BufferGeometry, MeshStandardMaterial>;

  constructor() {
    const material = new MeshStandardMaterial({ color: 0x17100c, roughness: 0.45 });
    this.mesh = new Mesh(antShape(), material);
    this.mesh.name = 'BeakMorsel';
    this.mesh.visible = false;
  }

  /** Across the beak's tip at `at`, the bird facing `yaw`; it struggles by `s` (seconds). */
  hold(at: Vector3, yaw: number, s: number): void {
    this.mesh.visible = true;
    this.mesh.position.copy(at);
    this.mesh.rotation.set(0.25 * Math.sin(s * 31), yaw + Math.PI / 2, 0.2 * Math.sin(s * 23));
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

/** The three balls as one shape: an ant seen from afar, facing +z. */
export function antShape(): BufferGeometry {
  const ball = new SphereGeometry(1, 8, 6).toNonIndexed();
  const round = ball.getAttribute('position');
  const [position, normal] = [new Float32Array(round.count * 9), new Float32Array(round.count * 9)];
  const v = new Vector3();
  PARTS.forEach(([along, long, thick], part) => {
    for (let k = 0; k < round.count; k++) {
      const at = (part * round.count + k) * 3;
      v.fromBufferAttribute(round, k);
      position.set([v.x * thick, v.y * thick, v.z * long + along], at);
      normal.set(
        v
          .set(v.x / thick, v.y / thick, v.z / long)
          .normalize()
          .toArray(),
        at,
      );
    }
  });
  ball.dispose();
  const shape = new BufferGeometry();
  shape.setAttribute('position', new BufferAttribute(position, 3));
  shape.setAttribute('normal', new BufferAttribute(normal, 3));
  return shape;
}
