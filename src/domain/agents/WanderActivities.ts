import type { VoxelGridView } from '../soil/VoxelGrid';
import { REGION_NEST } from '../world/Region';
import { type Zone, zoneAt } from '../world/Zone';
import type { AntActivities, AntActivity } from './AntActivity';
import type { Locomotion } from './Locomotion';
import type { WanderSystem } from './WanderSystem';

/**
 * What the wandering ants are doing (M1-03): walking or resting, in the garden, in a tunnel
 * or in a chamber. Asked for one ant at a time (the ant card), so it may allocate.
 */
export class WanderActivities implements AntActivities {
  readonly #wander: WanderSystem;
  readonly #moves: Locomotion;
  readonly #nest: VoxelGridView;
  readonly #zones: readonly Zone[];

  constructor(
    wander: WanderSystem,
    moves: Locomotion,
    nest: VoxelGridView,
    zones: readonly Zone[],
  ) {
    this.#wander = wander;
    this.#moves = moves;
    this.#nest = nest;
    this.#zones = zones;
  }

  activityOf(id: number): AntActivity | null {
    const i = this.#wander.indexOf(id);
    if (i < 0) return null;
    const region = this.#moves.region[i] ?? 0;
    return {
      kind: this.#wander.isWalking(i) ? 'walking' : 'resting',
      region,
      chamber: region === REGION_NEST ? this.#chamberAt(this.#moves.cell[i] ?? -1) : null,
    };
  }

  #chamberAt(cell: number): Zone['purpose'] | null {
    if (cell < 0) return null;
    const { sx, sy } = this.#nest;
    return zoneAt(this.#zones, cell % sx, Math.floor(cell / sx) % sy)?.purpose ?? null;
  }
}
