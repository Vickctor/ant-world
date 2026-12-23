import { zoneFloorPoint } from '@domain/player/nestPlaces';
import type { SimState } from '@domain/sim/SimState';
import type { Trail } from '@domain/trail/Trail';
import type { AphidColony } from '@domain/world/AphidColony';
import { REGION_NEST } from '@domain/world/Region';
import { keepsStores } from '@domain/world/Zone';
import type { SmellInfo, SmellKind } from '../playerInfo';

/** How far she smells each thing (mm), and how her nose follows a trail (content/balance/hud.ts). */
export interface SmellReach {
  readonly foodMm: number;
  readonly dangerMm: number;
  readonly trailMm: number;
  readonly nestMm: number;
  /** A trail smells at points this far apart (mm). */
  readonly trailStepMm: number;
}

export interface SmellParts {
  readonly reach: SmellReach;
  /** Where the entrance is on the ground, and its top in the nest's own mm. */
  readonly entrance: { readonly x: number; readonly z: number };
  readonly shaft: readonly [x: number, y: number, z: number];
  /** Where the aphids sit, by plant (`AphidColonyInfo.seats`). */
  readonly aphidSeats: readonly Float32Array[];
}

/** She notices this many things at most; the view has room for no more. */
export const MOST_SMELLS = 48;

/**
 * What the player's ant smells round her (M9-04, ADR-0124): food nobody has seen yet too, for
 * that is how she finds it. The nearest are the strongest.
 */
export class SmellAnswers {
  readonly #parts: SmellParts;
  readonly #spot = new Float32Array(3);
  #found: SmellInfo[] = [];
  #at: readonly [number, number, number] = [0, 0, 0];

  constructor(parts: SmellParts) {
    this.#parts = parts;
  }

  /** A new list every time; empty while the player is in no ant. */
  info(state: SimState): readonly SmellInfo[] {
    this.#found = [];
    const { labor } = state;
    const player = labor?.player;
    if (!labor || !player || player.id === null) return this.#found;
    const [x = 0, y = 0, z = 0] = player.now;
    this.#at = [x, y, z];
    const i = labor.agents.indexOf(player.id);
    if (labor.moves.region[i] === REGION_NEST) this.#inNest(state);
    else this.#inForest(state);
    return this.#found.sort((a, b) => b.strength - a.strength).slice(0, MOST_SMELLS);
  }

  #inForest({ food, aphids, trails, prey }: SimState): void {
    const { reach, entrance } = this.#parts;
    this.#add('nest', entrance.x, null, entrance.z, reach.nestMm);
    for (const item of food?.items ?? []) {
      if (!item.spoiled && !item.eaten) this.#add('food', item.x, null, item.z, reach.foodMm);
    }
    for (const herd of aphids?.colonies ?? []) this.#ofAphids(herd);
    for (const insect of prey?.items ?? []) {
      prey?.spot(insect, this.#spot);
      const [x = 0, z = 0] = this.#spot;
      this.#add('danger', x, null, z, reach.dangerMm);
    }
    for (const trail of trails?.list ?? []) if (trail.laid) this.#along(trail);
  }

  #ofAphids({ plant, count }: AphidColony): void {
    const { reach, aphidSeats } = this.#parts;
    const [x, y = 0, z = 0] = aphidSeats[plant] ?? [];
    if (count >= 1 && x !== undefined) this.#add('food', x, y, z, reach.foodMm);
  }

  #inNest({ nest, zones, colony }: SimState): void {
    const { reach, shaft } = this.#parts;
    this.#add('nest', ...shaft, reach.nestMm);
    if (!nest) return;
    for (const zone of zones?.list ?? []) {
      const queens = zone.id === colony?.queen?.chamber;
      if (!queens && !keepsStores(zone)) continue;
      this.#add(queens ? 'queen' : 'food', ...zoneFloorPoint(zone, nest), reach.nestMm);
    }
  }

  #along({ points }: Trail): void {
    const { trailMm, trailStepMm } = this.#parts.reach;
    for (let k = 2; k < points.length; k += 2) {
      const [ax = 0, az = 0, bx = 0, bz = 0] = points.slice(k - 2, k + 2);
      const steps = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / trailStepMm));
      for (let s = 0; s < steps; s++) {
        const t = s / steps;
        this.#add('trail', ax + (bx - ax) * t, null, az + (bz - az) * t, trailMm);
      }
    }
  }

  #add(kind: SmellKind, x: number, y: number | null, z: number, reachMm: number): void {
    const [ax, ay, az] = this.#at;
    const away = Math.hypot(x - ax, y === null ? 0 : y - ay, z - az);
    if (away < reachMm) this.#found.push({ kind, x, y, z, strength: 1 - away / reachMm });
  }
}
