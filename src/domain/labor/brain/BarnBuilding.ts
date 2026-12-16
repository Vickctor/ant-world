import { addBarnSoil, BARN_PLANT, barnWantsSoil } from '../../world/aphidBarn';
import { REGION_SURFACE } from '../../world/Region';
import {
  CARRY_SOIL_CODE,
  STEP_CARRY_BARN_SOIL,
  STEP_PLACE_BARN_SOIL,
  STEP_TAKE_BARN_SOIL,
  STEP_TEND,
  STEP_TO_BARN_SOIL,
} from '../AntAgents';
import { aphidsWanted } from './aphidTrip';
import type { BrainContext } from './BrainContext';
import type { BrainKit } from './BrainKit';
import type { Errand } from './Errand';

/**
 * Building the aphid barn (M3-02b, ADR-0057): while the shell is being made, a tender setting
 * out for the first plant's aphids takes a pellet from the mound by the entrance, carries it up
 * the stalk, puts it on the shell, and tends as ever. A pellet let go on the way (the rain, no
 * way there) is lost: the shell grows only when one is put on.
 */
export class BarnBuilding implements Errand {
  readonly steps = [
    STEP_TO_BARN_SOIL,
    STEP_TAKE_BARN_SOIL,
    STEP_CARRY_BARN_SOIL,
    STEP_PLACE_BARN_SOIL,
  ] as const;
  readonly #kit: BrainKit;

  constructor(kit: BrainKit) {
    this.#kit = kit;
  }

  /** A tender bound for plant `agents.item[i]` goes for a pellet first; whether it does. */
  setOut(i: number, ctx: BrainContext): boolean {
    const kit = this.#kit;
    const { agents } = kit;
    const mound = kit.places.mound;
    if (!mound || mound.length === 0 || agents.item[i] !== BARN_PLANT) return false;
    if (!barnWantsSoil(ctx.colony.projects)) return false;
    kit.goTo(i, STEP_TO_BARN_SOIL, REGION_SURFACE, kit.pick(mound));
    return true;
  }

  walk(i: number, _step: number, budget: number, ctx: BrainContext): number {
    if (aphidsWanted(this.#kit, i, ctx)) return this.#kit.follow(i, budget, ctx, this);
    this.#giveUp(i);
    return 0;
  }

  arrive(i: number, step: number): void {
    const { takeSoilMs, placeSoilMs } = this.#kit.balance.tend;
    if (step === STEP_TO_BARN_SOIL) this.#kit.work(i, STEP_TAKE_BARN_SOIL, takeSoilMs);
    else this.#kit.work(i, STEP_PLACE_BARN_SOIL, placeSoilMs);
  }

  blocked(i: number): void {
    this.#giveUp(i);
  }

  face(): void {}

  finish(i: number, step: number, ctx: BrainContext): void {
    const kit = this.#kit;
    const { agents } = kit;
    const plant = kit.places.plants[agents.item[i] ?? -1];
    if (!plant || !aphidsWanted(kit, i, ctx)) {
      this.#giveUp(i);
      return;
    }
    if (step === STEP_TAKE_BARN_SOIL) {
      agents.carryKind[i] = CARRY_SOIL_CODE;
      kit.goTo(i, STEP_CARRY_BARN_SOIL, plant.region, kit.pick(plant.aphidCells));
      return;
    }
    addBarnSoil(ctx.colony.projects, 1, ctx.events);
    agents.dropLoad(i);
    kit.work(i, STEP_TEND, kit.balance.tend.roundMs);
  }

  /** It lets the pellet go and decides afresh. */
  #giveUp(i: number): void {
    this.#kit.agents.dropLoad(i);
    this.#kit.abort(i);
  }
}
