import { Bone, Group, Skeleton } from '../gfx/three';

/** One bone at rest: whose child it is (−1: none's), and where it is in the animal's space (mm). */
export interface BoneAt {
  readonly parent: number;
  readonly at: readonly [number, number, number];
}

/**
 * An animal's bones as a tree (MV-05): each turns about its own joint, and carries its children
 * with it. At rest none is turned; the skin is drawn round them there. `lay…` of each animal's
 * moves starts from `rest()`. Allocates nothing once made.
 */
export class AnimalRig {
  /** Stands where the animal does: its feet at the origin, facing +z. */
  readonly object = new Group();
  readonly skeleton: Skeleton;
  readonly #bones: readonly Bone[];
  readonly #offsets: readonly (readonly [number, number, number])[];

  constructor(bones: readonly BoneAt[]) {
    this.#bones = bones.map(() => new Bone());
    this.#offsets = bones.map(({ parent, at }) => {
      const from = bones[parent]?.at ?? [0, 0, 0];
      return [at[0] - from[0], at[1] - from[1], at[2] - from[2]];
    });
    for (const [k, { parent }] of bones.entries()) {
      (this.#bones[parent] ?? this.object).add(this.bone(k));
    }
    this.rest();
    this.object.updateMatrixWorld(true);
    this.skeleton = new Skeleton([...this.#bones]);
  }

  bone(k: number): Bone {
    return this.#bones[k] as Bone;
  }

  /** Every bone as the skin was drawn. */
  rest(): void {
    for (let k = 0; k < this.#bones.length; k++) {
      const [x, y, z] = this.#offsets[k] as readonly [number, number, number];
      const bone = this.bone(k);
      bone.position.set(x, y, z);
      bone.rotation.set(0, 0, 0);
      bone.scale.set(1, 1, 1);
    }
  }

  /** Turns bone `k`: its nose down by `x`, to the left by `y`, its left side up by `z`. */
  turn(k: number, x: number, y = 0, z = 0): void {
    this.bone(k).rotation.set(x, y, z);
  }

  /** Moves bone `k` from its place at rest (mm). */
  shift(k: number, x: number, y: number, z: number): void {
    const [ox, oy, oz] = this.#offsets[k] as readonly [number, number, number];
    this.bone(k).position.set(ox + x, oy + y, oz + z);
  }
}
