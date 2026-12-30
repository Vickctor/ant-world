import { AIR, type SoilMaterial, type SoilMaterialTable } from './SoilMaterial';
import type { VoxelGridView } from './VoxelGrid';

/** A chamber's rectangle on the cut face (grid voxels, y up) and how deep it reaches back. */
export interface VaultBox {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
  /** The voxel layers from the cut face back. */
  readonly depthVoxels: number;
}

/**
 * Whether a chamber's roof holds (M3-02, ADR-0055; docs/ARCHITECTURE.md "Ásás és földkupac"):
 * the soil right above it must carry the chamber's width. Each material spans so many voxels
 * flat (`SoilMaterial.maxSpanDry`); an arched roof carries `vaultFactor` times that. The
 * weakest soil over the chamber decides (loose soil as damp as it lies down there: `flatSpan`); air over it (a hollow) holds nothing, and stone
 * carries any width. A pure function: the nest architect asks it before a chamber is marked,
 * and after the MVP the collapse rule may.
 */
export function vaultHolds(
  grid: VoxelGridView,
  materials: SoilMaterialTable,
  box: VaultBox,
  vaultFactor: number,
): boolean {
  const roof = box.y1 + 1;
  if (roof >= grid.sy) return false;
  const width = box.x1 - box.x0 + 1;
  const x0 = Math.max(0, box.x0);
  const x1 = Math.min(grid.sx - 1, box.x1);
  for (let z = Math.max(0, grid.sz - box.depthVoxels); z < grid.sz; z++) {
    for (let x = x0; x <= x1; x++) {
      const id = grid.materialAt(x, roof, z);
      if (id === AIR) return false;
      const material = materials.get(id);
      if (material.diggable && flatSpan(material) * vaultFactor < width) return false;
    }
  }
  return true;
}

/**
 * The flat span `material` carries in the nest. Loose soil (sand) trickles only where it dries
 * out: a few centimetres down it is damp, the water holds its grains together, and it carries
 * its wet span (ADR-0161). Bound soil is weaker wet, but it is judged dry, as it was dug.
 */
function flatSpan(material: SoilMaterial): number {
  return material.loose ? material.maxSpanWet : material.maxSpanDry;
}
