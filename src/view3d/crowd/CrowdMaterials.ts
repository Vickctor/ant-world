import { CarriedFoodMaterial } from '../gfx/materials/CarriedFoodMaterial';
import { type CrowdFinish, CrowdMaterial } from '../gfx/materials/CrowdMaterial';
import type { DataTexture } from '../gfx/three';
import { boneIndex } from './antRig';
import { CROP_SWELL, carriedColors } from './carriedFood';
import { gasterPivot } from './crowdAnchors';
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

  constructor(boneTable: DataTexture, colorTable: DataTexture) {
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
      material = new CrowdMaterial(this.#boneTable, this.#colorTable, gaster, finish, coat);
      this.#bodies.set(finish, material);
    }
    return material;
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
