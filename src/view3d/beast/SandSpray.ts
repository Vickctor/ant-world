import {
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  Quaternion,
  SphereGeometry,
  Vector3,
} from '../gfx/three';
import { hash2 } from '../shapes/noise';
import { STRIKE } from './pitStrike';

const PER_THROW = 14;
const FALL = 900;
const FLIES_S = 0.75;
const LEVEL = new Quaternion();

/** The sand the antlion throws at the ant on its slope (MV-04). */
export class SandSpray {
  readonly mesh: InstancedMesh;
  readonly #matrix = new Matrix4();
  readonly #at = new Vector3();
  readonly #size = new Vector3();

  constructor() {
    const material = new MeshStandardMaterial({ color: 0x8f7048, roughness: 1 });
    this.mesh = new InstancedMesh(
      new SphereGeometry(1, 5, 4),
      material,
      PER_THROW * STRIKE.throws.length,
    );
    this.mesh.name = 'SandSpray';
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  hide(): void {
    this.mesh.visible = false;
  }

  /** `s` seconds into the strike at an ant towards `turn`, in a pit of this size (mm). */
  show(s: number, turn: number, radius: number, depth: number): void {
    let k = 0;
    for (const [round, at] of STRIKE.throws.entries()) {
      for (let grain = 0; grain < PER_THROW; grain++, k++) {
        this.#place(k, s - at - 0.08, turn, hashes(round * PER_THROW + grain), radius, depth);
      }
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.visible = true;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as MeshStandardMaterial).dispose();
    this.mesh.dispose();
  }

  #place(
    k: number,
    s: number,
    turn: number,
    [side, far, high, big]: readonly number[],
    radius: number,
    depth: number,
  ): void {
    const flies = s > 0 && s < FLIES_S;
    const way = turn + ((side ?? 0) - 0.5) * 1.3;
    const out = radius * (0.4 + 0.9 * (far ?? 0)) * (s / FLIES_S) * 1.4;
    const up = -depth + (150 + 90 * (high ?? 0)) * s - (FALL / 2) * s * s;
    // One that is still in the pit is hidden by the ground drawn over it: only the rest shows.
    this.#at.set(Math.cos(way) * out, up, Math.sin(way) * out);
    this.#size.setScalar(flies && up > 0 ? 0.28 + 0.3 * (big ?? 0) : 0);
    this.#matrix.compose(this.#at, LEVEL, this.#size);
    this.mesh.setMatrixAt(k, this.#matrix);
  }
}

function hashes(k: number): readonly number[] {
  return [hash2(k, 1, 7), hash2(k, 2, 7), hash2(k, 3, 7), hash2(k, 4, 7)];
}
