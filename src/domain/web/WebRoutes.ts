import { DistanceField } from '../nav/DistanceField';
import { ANCHOR_FLOATS, UNREACHABLE } from '../nav/NavGraph';
import type { Pathfinder } from '../nav/Pathfinder';
import type { SimState } from '../sim/SimState';
import { REGION_SURFACE } from '../world/Region';
import type { SurfaceNav } from '../world/SurfaceNav';

/** A way the ants use from the entrance: x, z pairs (mm). */
export type Way = readonly number[];

export interface WebRoutesParts {
  readonly paths: Pick<Pathfinder, 'nextStep'>;
  readonly surface: SurfaceNav;
  readonly entranceCell: number;
  /** The foot of each plant, by its index (cells of the garden). */
  readonly plantCells: readonly number[];
}

/**
 * The ways the ants walk most (M7-06): from the entrance to the plants whose aphids they know, as
 * the marks and the trails lead them now. Searched on a field of its own, only on the day a web
 * is spun, so the ants' own ways are not touched.
 */
export class WebRoutes {
  readonly #parts: WebRoutesParts;

  constructor(parts: WebRoutesParts) {
    this.#parts = parts;
  }

  ways({ aphids }: SimState): Way[] {
    const { surface, entranceCell, plantCells } = this.#parts;
    const known = plantCells.filter((_, plant) => {
      const colony = aphids?.byPlant(plant);
      return colony?.known && colony.count >= 1;
    });
    if (known.length === 0) return [];
    // Towards the entrance: one field serves every plant.
    const field = new DistanceField(surface.cellCount);
    field.reset(surface, entranceCell);
    return known.map((cell) => this.#wayFrom(cell, field)).filter((way) => way.length > 2);
  }

  /** From the entrance to `foot`. */
  #wayFrom(foot: number, field: DistanceField): Way {
    const { paths, surface } = this.#parts;
    if (field.get(foot) >= UNREACHABLE) return [];
    const at = new Float32Array(ANCHOR_FLOATS);
    const points: [number, number][] = [];
    for (let cell = foot; cell >= 0; cell = paths.nextStep(REGION_SURFACE, cell, field, 1)) {
      surface.anchor(cell, at, 0);
      points.push([at[0] ?? 0, at[2] ?? 0]);
    }
    return points.reverse().flat();
  }
}

/** The point `share` (0 … 1) of its length along `way`, and that length. */
export function alongWay(way: Way, share: number): { x: number; z: number; lengthMm: number } {
  let lengthMm = 0;
  for (let k = 2; k + 1 < way.length; k += 2) lengthMm += legOf(way, k);
  let left = lengthMm * share;
  for (let k = 2; k + 1 < way.length; k += 2) {
    const leg = legOf(way, k);
    if (left <= leg && leg > 0) {
      const t = left / leg;
      const x = (way[k - 2] ?? 0) + ((way[k] ?? 0) - (way[k - 2] ?? 0)) * t;
      const z = (way[k - 1] ?? 0) + ((way[k + 1] ?? 0) - (way[k - 1] ?? 0)) * t;
      return { x, z, lengthMm };
    }
    left -= leg;
  }
  return { x: way.at(-2) ?? 0, z: way.at(-1) ?? 0, lengthMm };
}

function legOf(way: Way, k: number): number {
  return Math.hypot((way[k] ?? 0) - (way[k - 2] ?? 0), (way[k + 1] ?? 0) - (way[k - 1] ?? 0));
}
