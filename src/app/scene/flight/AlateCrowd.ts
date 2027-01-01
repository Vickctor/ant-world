import { CritterCrowd } from '@view3d/garden/CritterCrowd';
import type { GroundVeil } from '@view3d/gfx/GardenVeil';
import { type BufferGeometry, Group } from '@view3d/gfx/three';
import { type AlateSex, alateShape } from './alateShapes';

const NO_TINT = [1, 1, 1] as const;
const ROUGH = 0.45;

/** The winged ants drawn at one place: queens and males, at rest and on the wing. */
export class AlateCrowd {
  readonly object = new Group();
  readonly #shapes: BufferGeometry[] = [];
  readonly #crowds: Readonly<Record<AlateSex, readonly [CritterCrowd, CritterCrowd]>>;

  constructor(most: number, veil: GroundVeil | null) {
    const crowd = (sex: AlateSex, flying: boolean) => {
      const shape = alateShape(sex, flying);
      this.#shapes.push(shape);
      const made = new CritterCrowd(shape, most, veil, ROUGH);
      this.object.add(made.mesh);
      return made;
    };
    const both = (sex: AlateSex) => [crowd(sex, false), crowd(sex, true)] as const;
    this.#crowds = { queen: both('queen'), male: both('male') };
    this.object.name = 'Alates';
  }

  clear(): void {
    for (const crowds of Object.values(this.#crowds)) for (const crowd of crowds) crowd.clear();
  }

  /** One on its feet; `step`: where its legs are in their step (rad). */
  stand(sex: AlateSex, x: number, y: number, z: number, yaw: number, step: number): void {
    add(this.#crowds[sex][0], x, y, z, yaw, step);
  }

  /** One on the wing, its wings `wings` up (rad). */
  fly(sex: AlateSex, x: number, y: number, z: number, yaw: number, wings: number): void {
    add(this.#crowds[sex][1], x, y, z, yaw, wings);
  }

  flush(): void {
    for (const crowds of Object.values(this.#crowds)) for (const crowd of crowds) crowd.flush();
  }

  dispose(): void {
    for (const crowds of Object.values(this.#crowds)) for (const crowd of crowds) crowd.dispose();
    for (const shape of this.#shapes) shape.dispose();
    this.object.clear();
  }
}

function add(
  crowd: CritterCrowd,
  x: number,
  y: number,
  z: number,
  yaw: number,
  pose: number,
): void {
  const k = crowd.add(x, y, z, yaw, 1, pose);
  if (k >= 0) crowd.tint(k, NO_TINT);
}
