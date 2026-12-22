import { FOREST_DETAIL } from '@content/forestDetail';
import { SeededRng } from '@domain/core/SeededRng';
import type { GardenGround } from '@domain/world/GardenGround';
import type { ModelCopy } from './bakeModels';
import { litterCopy, litterUnder, litterUnderSapling, strayFrom } from './litterCopies';
import { branchCopy, branchesUnder, logCopies, trunkCopy } from './woodCopies';

const STRAY_SEED = 0x5eaf;
const MM2_PER_M2 = 1e6;

/** The 2 m forest's wood, drawn in full, and its litter, drawn plainer (M7-03a). */
export interface NearWood {
  readonly wood: readonly ModelCopy[];
  readonly litter: readonly ModelCopy[];
}

/**
 * The models of the forest round the clearing: trunks, logs with some stumps, fallen branches,
 * and litter thick at the trees' feet and thin elsewhere, none of it stray on the clearing.
 * Everything comes from its thing's own seed, so the same forest looks the same in every game.
 */
export function nearWood(ground: GardenGround): NearWood {
  const layout = ground.forest;
  if (!layout) return { wood: [], litter: [] };
  const wood: ModelCopy[] = [];
  const litter: ModelCopy[] = [];
  for (const trunk of layout.trunks) {
    wood.push(trunkCopy(trunk), ...branchesUnder(trunk));
    litter.push(...litterUnder(trunk, new SeededRng(trunk.seed)));
  }
  for (const log of layout.logs) wood.push(...logCopies(log));
  for (const sapling of layout.saplings) {
    litter.push(...litterUnderSapling(sapling, new SeededRng(sapling.seed)));
  }
  const rng = new SeededRng(STRAY_SEED);
  const half = ground.halfMm;
  const areaM2 = (2 * half) ** 2 / MM2_PER_M2;
  const { strayPerM2, leavesPerModel } = FOREST_DETAIL.litter;
  const scatter = (count: number, put: (x: number, z: number) => void) => {
    for (let k = 0; k < Math.round(count); k++) {
      const x = (rng.float() * 2 - 1) * half;
      const z = (rng.float() * 2 - 1) * half;
      if (ground.inForest(x, z)) put(x, z);
    }
  };
  scatter((strayPerM2 * areaM2) / leavesPerModel, (x, z) =>
    litter.push(litterCopy(strayFrom(layout.trunks, x, z, rng), x, z, rng)),
  );
  scatter(FOREST_DETAIL.branches.perM2 * areaM2, (x, z) => wood.push(branchCopy(x, z, rng)));
  const inside = ({ x, z }: ModelCopy) => Math.max(Math.abs(x), Math.abs(z)) <= half;
  return { wood: wood.filter(inside), litter: litter.filter(inside) };
}
