import type { SightingController, SightingKind } from '@application/controllers/SightingController';
import { type PerspectiveCamera, Vector3 } from '@view3d/gfx/three';

/** Out of the view by this much (1 is its edge) an animal gets its mark. */
const EDGE = 1.02;

/** An animal that is worth a look. */
export interface GuestSight {
  readonly kind: SightingKind;
  /** It is after the ants. */
  readonly danger: boolean;
  /** Where it is (mm)… */
  readonly at: { readonly x: number; readonly y: number; readonly z: number };
  /** …and where the camera goes to see it: where it is going to be. */
  readonly goes: { readonly x: number; readonly z: number };
}

/** Tells the mark at the screen's edge which animal is there, and which way (MV-01, MV-05). */
export class GuestMark {
  readonly #place = new Vector3();
  /** The garden was drawn since the last `sync`. */
  #drawn = false;

  /** A few times a second, in both views. */
  sync(sighting: SightingController, sight: GuestSight | null): void {
    sighting.show(sight?.kind ?? null, sight?.danger);
    if (sight) sighting.moveTo(sight.goes.x, sight.goes.z);
    // From the nest it is somewhere above.
    if (!this.#drawn) sighting.point(0, -2, sight !== null);
    this.#drawn = false;
  }

  /** Once per frame while the garden is in sight; `atEye`: from an ant's eye, with no mark. */
  update(
    sighting: SightingController,
    sight: GuestSight | null,
    camera: PerspectiveCamera,
    atEye: boolean,
  ): void {
    this.#drawn = true;
    if (!sight) {
      sighting.point(0, 0, false);
      return;
    }
    const { x, y, z } = sight.at;
    const at = this.#place.set(x, y, z).applyMatrix4(camera.matrixWorldInverse);
    const behind = at.z > 0;
    at.applyMatrix4(camera.projectionMatrix);
    const [right, down] = behind ? [-at.x, at.y] : [at.x, -at.y];
    const out = behind || Math.abs(right) > EDGE || Math.abs(down) > EDGE;
    sighting.point(right, down, out && !atEye);
  }
}
