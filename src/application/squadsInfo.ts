import type { ColonyLabor } from '@domain/labor/ColonyLabor';
import type { PreyKind } from '@domain/prey/PreyBalance';
import type { Simulation } from '@domain/sim/Simulation';
import type { Squad } from '@domain/squad/Squad';
import type { Squads } from '@domain/squad/Squads';
import type { FoodKind } from '@domain/world/FoodItem';
import { REGION_SURFACE } from '@domain/world/Region';

/**
 * Why a squad rests in the nest: the player's alarm (MS-11), the weather (or a note's answer), the
 * midday heat, the night.
 */
export type SquadRest = 'alarm' | 'weather' | 'midday' | 'night';

/** One of the player's squads (MS-05b): where it was sent, for what, and how it is getting on. */
export interface SquadInfo {
  readonly slot: number;
  readonly x: number;
  readonly z: number;
  readonly radiusMm: number;
  /** The food it was sent for; null for a place. */
  readonly food: FoodKind | null;
  /** The living insect it hunts (MS-09), and whether it has set on it; null and false if none. */
  readonly prey: PreyKind | null;
  readonly preyId: number | null;
  readonly attacking: boolean;
  /** The strength that insect has left, 0–1; null when it hunts none. */
  readonly vigour: number | null;
  /** The ants it lost since it was last sent. */
  readonly lost: number;
  /** Its ants' ids; the same array while they are the same. */
  readonly members: readonly number[];
  /** How many of them are in its circle now. */
  readonly arrived: number;
  /** Bites and crops its ants took since the last order. */
  readonly loads: number;
  /** Why it rests in the nest now; null when it is out. */
  readonly rest: SquadRest | null;
}

export interface SquadsInfo {
  /** Changes when a squad is formed, sent elsewhere or ends, and when it loses an ant. */
  readonly version: number;
  /** The ants in no work, in no squad and laying no trail: those a new squad can have. */
  readonly free: number;
  /** The ants hurt in a hunt, resting in the nest (MS-09): in no squad, but not free. */
  readonly resting: number;
  readonly squads: readonly SquadInfo[];
}

/** A squad's ant at most this far outside the circle is there (mm): it stands where it can. */
const EDGE_MM = 8;

/** Answers what the player's squads are doing (MS-05b, ADR-0064). */
export class SquadAnswers {
  readonly #simulation: Simulation;
  readonly #labor: ColonyLabor;
  readonly #pos = new Float32Array(3);
  /** How many of each squad are there, by slot; counted anew for every answer. */
  readonly #there = new Map<number, number>();
  /** The members by slot, as of `#version`. */
  readonly #members = new Map<number, readonly number[]>();
  #version = -1;

  constructor(simulation: Simulation, labor: ColonyLabor) {
    this.#simulation = simulation;
    this.#labor = labor;
  }

  info(): SquadsInfo | null {
    const { squads, colony, shares, trails } = this.#simulation;
    if (!squads || !colony || !shares) return null;
    if (squads.version !== this.#version) {
      this.#version = squads.version;
      this.#members.clear();
      for (const squad of squads.list) this.#members.set(squad.slot, [...squad.ants]);
    }
    this.#count(squads);
    const reserve = shares.crewOf(colony.population.countBy('worker')).reserve;
    return {
      version: squads.version,
      resting: squads.resting,
      free: Math.max(0, reserve - squads.size - (trails?.size ?? 0)),
      squads: squads.list.map((squad) => this.#squad(squad, squads.sheltering)),
    };
  }

  #squad(squad: Squad, sheltering: boolean): SquadInfo {
    const { x, z, radiusMm, item, prey } = squad.order;
    const members = this.#members.get(squad.slot) ?? [];
    const hunted = prey === null ? null : (this.#simulation.prey?.byId(prey) ?? null);
    return {
      slot: squad.slot,
      x,
      z,
      radiusMm,
      food: item === null ? null : (this.#simulation.food?.byId(item)?.kind ?? null),
      prey: hunted?.kind ?? null,
      preyId: prey,
      attacking: squad.attacking,
      vigour: hunted?.vigour ?? null,
      lost: Math.max(0, squad.sent - squad.size),
      members,
      arrived: this.#there.get(squad.slot) ?? 0,
      loads: squad.loads,
      rest: this.#rest(squad, sheltering),
    };
  }

  #rest(squad: Squad, sheltering: boolean): SquadRest | null {
    const { day, temporary } = this.#simulation;
    if (sheltering && (temporary?.alarmUntil ?? null) !== null) return 'alarm';
    if (sheltering) return day?.middayRest ? 'midday' : 'weather';
    return day?.nightRest && !squad.order.awake ? 'night' : null;
  }

  /** Counts the ants in their squads' circles. */
  #count(squads: Squads): void {
    this.#there.clear();
    if (squads.size === 0) return;
    const { agents, moves } = this.#labor;
    for (let i = 0; i < agents.count; i++) {
      const squad = squads.of(agents.ids[i] ?? 0);
      if (!squad || moves.region[i] !== REGION_SURFACE) continue;
      moves.position(i, this.#pos, 0);
      const { x, z, radiusMm } = squad.order;
      const away = Math.hypot((this.#pos[0] ?? 0) - x, (this.#pos[2] ?? 0) - z);
      if (away > radiusMm + EDGE_MM) continue;
      this.#there.set(squad.slot, (this.#there.get(squad.slot) ?? 0) + 1);
    }
  }
}

/** Null where no ants walk (a game without a colony). */
export function squadAnswers(
  simulation: Simulation,
  labor: ColonyLabor | null | undefined,
): SquadAnswers | null {
  return labor ? new SquadAnswers(simulation, labor) : null;
}
