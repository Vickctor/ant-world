import type { Storm } from '../climate/Storm';
import type { Ant } from '../colony/Ant';
import { drawRng } from '../core/drawRng';
import { hashString } from '../core/hash';
import { mg } from '../core/units';
import type { DifficultyPolicy } from '../difficulty/DifficultyPolicy';
import type { SimState } from '../sim/SimState';
import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { ECONOMY_PERIOD_MS } from '../sim/timing';
import { REGION_NEST } from '../world/Region';
import type { Zone } from '../world/Zone';
import type { CloudburstBalance } from './StoryBalance';

const FLOOD_SALT = hashString('story-flood');

export interface FloodParts {
  readonly seed: number;
  readonly difficulty: DifficultyPolicy;
  readonly balance: CloudburstBalance;
  /** A garden hour of weather, and a slot of the soil's moisture (ms). */
  readonly hourMs: number;
  readonly slotMs: number;
  /** What a drowned worker's body weighs (mg). */
  readonly bodyMg: number;
  /** Whether the cloudburst's water reaches `zone`. */
  reaches(zone: Zone, burst: boolean): boolean;
}

/**
 * What a cloudburst takes while the entrance is open (M5-03a, ADR-0127): in each ten minutes a
 * few of the workers in the nest drown and some of the food in the flooded store chambers is
 * spoilt; the young drown by the soil's moisture (`Waterlogging`). The queen never does. Every
 * rampart keeps a part of the water out (M8-03). Every
 * slot is reckoned once, in order, so live play and a long step cost the same. Tells when the
 * storm has passed. Runs after the weather, before the rules and the work.
 */
export class FloodSystem implements SimSystem {
  readonly id = 'flood';
  readonly periodMs = ECONOMY_PERIOD_MS;
  readonly #parts: FloodParts;

  constructor(parts: FloodParts) {
    this.#parts = parts;
  }

  update(context: SystemContext): void {
    const { state, events } = context;
    const storm = state.weather?.storm;
    if (!storm || storm.over) return;
    const { hourMs, slotMs } = this.#parts;
    const perHour = hourMs / slotMs;
    const first = storm.fromSlot * perHour;
    const last = (storm.toSlot + 1) * perHour - 1;
    const closed = Math.floor(state.clock.worldMs / slotMs) - 1;
    const open = !state.temporary?.seal.shut;
    for (let slot = (storm.doneSlot ?? first - 1) + 1; slot <= Math.min(closed, last); slot++) {
      storm.doneSlot = slot;
      const rains = state.weather?.kindIn(Math.floor(slot / perHour)) === 'rain';
      if (open && rains) this.#flood(context, storm, slot, last - first + 1);
    }
    if (closed < last) return;
    storm.over = true;
    const { floodedSlots, ants, sugarMg, proteinMg } = storm;
    const flooded = floodedSlots > 0;
    events.emit({ type: 'CloudburstOver', flooded, ants, sugarMg, proteinMg });
  }

  #flood(context: SystemContext, storm: Storm, slot: number, slots: number): void {
    storm.floodedSlots++;
    this.#spoil(context.state, storm, slots);
    this.#drown(context, storm, slot, slots);
  }

  #spoil({ colony, zones, works }: SimState, storm: Storm, slots: number): void {
    const { balance, difficulty } = this.#parts;
    const wet = this.#wetStores(zones?.list ?? [], !storm.mild);
    if (!colony || wet === 0) return;
    const scale =
      (storm.mild ? balance.mildScale : 1) * (difficulty.huntKills ? 1 : balance.gentleScale);
    const getsIn = 1 - (works?.keepsOut ?? 0);
    const share = 1 - (1 - balance.storeShare * wet * scale * getsIn) ** (1 / slots);
    storm.sugarMg += colony.stores.withdraw('sugar', mg(colony.stores.amount('sugar') * share));
    const protein = colony.stores.amount('protein');
    storm.proteinMg += colony.stores.withdraw('protein', mg(protein * share));
  }

  /** The share of the store chambers the water reaches. */
  #wetStores(zones: readonly Zone[], burst: boolean): number {
    let all = 0;
    let wet = 0;
    for (const zone of zones) {
      if (zone.purpose !== 'store' && zone.purpose !== 'founding') continue;
      all++;
      if (this.#parts.reaches(zone, burst)) wet++;
    }
    return all === 0 ? 0 : wet / all;
  }

  #drown({ state, events, bioMs }: SystemContext, storm: Storm, slot: number, slots: number) {
    const { colony, squads, works } = state;
    const { balance, difficulty, bodyMg } = this.#parts;
    if (!colony || !difficulty.huntKills) return;
    const scale = difficulty.huntToll * (storm.mild ? balance.mildScale : 1);
    const getsIn = 1 - (works?.keepsOut ?? 0);
    const expected = (colony.workers * balance.drownShare * scale * getsIn) / slots;
    const rng = drawRng(FLOOD_SALT, this.#parts.seed, slot);
    // The fraction is a chance, so on average as many drown as expected.
    const count = Math.floor(expected + rng.float());
    for (let k = 0; k < count && !difficulty.spares(colony.workers, colony.heldWorkers); k++) {
      const inside = indoors(state);
      const ant = inside[Math.floor(rng.float() * inside.length)];
      if (!ant) return;
      squads?.lose(ant.id);
      colony.lose(ant, 'flood', bioMs, bodyMg, events);
      storm.ants++;
    }
  }
}

/** The workers in the nest now (all of them where nobody has a place). */
function indoors({ colony, labor }: SimState): readonly Ant[] {
  const workers = colony?.population.workers() ?? [];
  if (!labor) return workers;
  const { agents, moves } = labor;
  const out = new Set<number>();
  for (let i = 0; i < agents.count; i++) {
    const ant = agents.ants[i];
    if (ant && moves.region[i] !== REGION_NEST) out.add(ant.id);
  }
  return workers.filter(({ id }) => !out.has(id));
}
