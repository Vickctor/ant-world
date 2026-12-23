import { CarriedFoodMaterial } from '../gfx/materials/CarriedFoodMaterial';
import { type CrowdFinish, CrowdMaterial } from '../gfx/materials/CrowdMaterial';
import { HeadGesture } from '../gfx/materials/headGesture';
import type { DataTexture } from '../gfx/three';
import { boneIndex } from './antRig';
import { CROP_SWELL, carriedColors } from './carriedFood';
import { gasterPivot, gestureRig } from './crowdAnchors';
import type { CrowdMeshData } from './crowdMesh';

/**
 * One creature's materials, shared by its levels of detail: three.js compiles every material
 * object on its own, so a level each would cost the start several times over (ADR-0120).
 */
export class CrowdMaterials {
  readonly #boneTable: DataTexture;
  readonly #colorTable: DataTexture;
  readonly #bodies = new Map<CrowdFinish, CrowdMaterial>();
  #bite: CarriedFoodMaterial | null = null;

  /** Her antennae and jaws move by themselves (M9-08); null until a body has been made. */
  #gesture: HeadGesture | null = null;
  readonly #gestures: boolean;

  /** `gestures`: the player's own ant. */
  constructor(boneTable: DataTexture, colorTable: DataTexture, gestures = false) {
    this.#gestures = gestures;
    this.#boneTable = boneTable;
    this.#colorTable = colorTable;
  }

  /** The body's; `near`: seen close enough for the shell's pits and down. */
  body(mesh: CrowdMeshData, near: boolean): CrowdMaterial {
    const finish = mesh.shell ? (near ? 'near' : 'far') : 'flat';
    let material = this.#bodies.get(finish);
    if (!material) {
      const gaster = { bone: boneIndex('gaster'), pivot: gasterPivot(mesh), ...CROP_SWELL };
      const coat = mesh.shell?.coat;
      const rig = this.#gestures && !this.#gesture ? gestureRig(mesh) : null;
      if (rig) this.#gesture = new HeadGesture(rig);
      material = new CrowdMaterial(
        this.#boneTable,
        this.#colorTable,
        gaster,
        finish,
        coat,
        this.#gesture,
      );
      this.#bodies.set(finish, material);
    }
    return material;
  }

  /** Each antenna down by so much, the jaws open by `jaws` (radians). */
  setGesture(left: number, right: number, jaws: number): void {
    this.#gesture?.value.value.set(left, right, jaws);
  }

  /** The bites' in the mandibles. */
  get bite(): CarriedFoodMaterial {
    this.#bite ??= new CarriedFoodMaterial(
      this.#boneTable,
      boneIndex('socket_mouth'),
      carriedColors(),
    );
    return this.#bite;
  }

  dispose(): void {
    for (const material of this.#bodies.values()) material.dispose();
    this.#bodies.clear();
    this.#bite?.dispose();
    this.#bite = null;
  }
}
