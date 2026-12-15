import type { CommandHandlers } from '../sim/CommandHandler';
import { AIR, type SoilMaterialTable } from './SoilMaterial';
import type { VoxelGrid } from './VoxelGrid';

/** The largest disc the debug dig accepts, in voxels. */
export const MAX_DIG_RADIUS = 8;

/** Handlers of the soil commands; `materials` says what can be dug. */
export function soilCommandHandlers(materials: SoilMaterialTable) {
  return {
    DebugDig: {
      validate(state, command) {
        const grid = state.nest;
        if (grid === null) {
          return 'invalid-value';
        }
        const { x, y, radius, depth } = command;
        const valid =
          Number.isInteger(x) &&
          Number.isInteger(y) &&
          Number.isInteger(depth) &&
          x >= 0 &&
          y >= 0 &&
          x < grid.sx &&
          y < grid.sy &&
          radius >= 0.5 &&
          radius <= MAX_DIG_RADIUS &&
          depth >= 1 &&
          depth < grid.sz;
        return valid ? null : 'invalid-value';
      },
      apply(state, command) {
        const grid = state.nest;
        if (grid === null) return;
        const { x, y, radius, depth, fill } = command;
        digDisc(grid, materials, x, y, radius, grid.sz - depth, fill);
      },
    },
  } satisfies Pick<CommandHandlers, 'DebugDig'>;
}

/** Digs (or fills) every column of the disc of `radius` voxels around (x, y) in the grid. */
function digDisc(
  grid: VoxelGrid,
  materials: SoilMaterialTable,
  x: number,
  y: number,
  radius: number,
  zBack: number,
  fill: boolean,
): void {
  const reach = Math.ceil(radius);
  for (let dy = -reach; dy <= reach; dy++) {
    for (let dx = -reach; dx <= reach; dx++) {
      if (dx * dx + dy * dy > radius * radius) continue;
      const vx = x + dx;
      const vy = y + dy;
      if (vx < 0 || vy < 0 || vx >= grid.sx || vy >= grid.sy) continue;
      digColumn(grid, materials, vx, vy, zBack, fill);
    }
  }
}

/**
 * Hollows (or with `fill`, refills) the column at (vx, vy) from grid z `zBack` to the cut face.
 * Filling takes the material behind the hollow, so the strata stay whole.
 */
function digColumn(
  grid: VoxelGrid,
  materials: SoilMaterialTable,
  vx: number,
  vy: number,
  zBack: number,
  fill: boolean,
): void {
  const behind = grid.materialAt(vx, vy, zBack - 1);
  const filler = behind === AIR ? grid.materialAt(vx, vy, -1) : behind;
  for (let z = zBack; z < grid.sz; z++) {
    const cell = grid.index(vx, vy, z);
    const material = grid.material(cell);
    if (fill) {
      if (material === AIR) grid.set(cell, filler);
    } else if (material !== AIR && materials.get(material).diggable) {
      grid.set(cell, AIR);
    }
  }
}
