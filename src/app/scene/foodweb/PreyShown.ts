import { CritterCrowd } from '@view3d/garden/CritterCrowd';
import type { GroundVeil } from '@view3d/gfx/GardenVeil';
import type { BufferGeometry } from '@view3d/gfx/three';

/** One small animal another one is after (MV-06), drawn where it is laid this frame. */
export class PreyShown {
  readonly #crowd: CritterCrowd;
  readonly at = { x: 0, y: 0, z: 0 };

  constructor(shape: BufferGeometry, veil: GroundVeil, roughness = 0.6) {
    this.#crowd = new CritterCrowd(shape, 1, veil, roughness);
    this.#crowd.mesh.name = 'Prey';
  }

  get object(): CritterCrowd['mesh'] {
    return this.#crowd.mesh;
  }

  get visible(): boolean {
    return this.#crowd.count > 0;
  }

  /** `size` times its own size at (x, y, z), its head along `yaw`; `pose`: its wings or its creep. */
  lay(x: number, y: number, z: number, yaw: number, size: number, pose = 0): void {
    this.at.x = x;
    this.at.y = y;
    this.at.z = z;
    this.#crowd.clear();
    this.#crowd.add(x, y, z, yaw, size, pose);
    this.#crowd.flush();
  }

  /** The colour its wings take (linear). */
  tint(colour: readonly [number, number, number]): void {
    this.#crowd.tint(0, colour);
  }

  hide(): void {
    if (!this.visible) return;
    this.#crowd.clear();
    this.#crowd.flush();
  }

  dispose(): void {
    this.#crowd.dispose();
  }
}
