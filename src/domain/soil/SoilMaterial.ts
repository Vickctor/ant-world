/** A voxel's material: an index into the material table; 0 is air. */
export type SoilMaterialId = number;

export const AIR: SoilMaterialId = 0;

/** One soil material (docs/ARCHITECTURE.md "Voxelrács"); the data lives in `content/soil`. */
export interface SoilMaterial {
  readonly key: string;
  readonly id: SoilMaterialId;
  readonly diggable: boolean;
  /** Loose soil trickles (sand); used by the settler and the collapse rule. */
  readonly loose: boolean;
  /** Work of one ant to dig one voxel, in simulated milliseconds. */
  readonly digWorkMs: number;
  /** Widest unsupported ceiling, in voxels, dry and wet: the architect keeps below it. */
  readonly maxSpanDry: number;
  readonly maxSpanWet: number;
}

/** The materials by id, checked once: ids are 0..n-1 in order, and 0 is air. */
export class SoilMaterialTable {
  readonly #materials: readonly SoilMaterial[];

  constructor(materials: readonly SoilMaterial[]) {
    materials.forEach((material, index) => {
      if (material.id !== index) {
        throw new Error(`Soil material ${material.key} has id ${material.id}, expected ${index}`);
      }
    });
    if (materials[AIR]?.key !== 'air') {
      throw new Error('Soil material 0 must be air');
    }
    if (materials.length > 256) {
      throw new RangeError('At most 256 soil materials fit in a voxel byte');
    }
    this.#materials = materials;
  }

  get count(): number {
    return this.#materials.length;
  }

  get(id: SoilMaterialId): SoilMaterial {
    const material = this.#materials[id];
    if (!material) {
      throw new RangeError(`Unknown soil material id ${id}`);
    }
    return material;
  }

  idOf(key: string): SoilMaterialId {
    const material = this.#materials.find((m) => m.key === key);
    if (!material) {
      throw new RangeError(`Unknown soil material '${key}'`);
    }
    return material.id;
  }
}
